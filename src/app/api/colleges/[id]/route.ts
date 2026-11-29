import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { isAdmin, isViewOnly } from '@/lib/permissions';
import { collegeSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { id } = params;

    // Tenant Isolation
    if (isViewOnly(user) && user.collegeId !== id) {
      return NextResponse.json({ success: false, message: 'Forbidden. You do not have permission to view another college.' }, { status: 403 });
    }

    if (!isAdmin(user) && !isViewOnly(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const college = await prisma.college.findUnique({
      where: { id, deletedAt: null },
      include: {
        users: {
          where: { role: 'COLLEGE', deletedAt: null },
          select: {
            id: true,
            username: true,
            email: true,
            status: true,
            lastLoginAt: true,
            mustChangePassword: true,
            updatedAt: true,
          },
        },
        teachers: {
          where: { deletedAt: null },
          select: {
            id: true,
            name: true,
            department: true,
            phone: true,
            status: true,
            user: { select: { id: true, username: true, email: true, status: true, lastLoginAt: true } },
          },
        },
        _count: {
          select: {
            students: { where: { deletedAt: null } },
            collegeSubjects: { where: { deletedAt: null } },
            teachers: { where: { deletedAt: null } },
          },
        },
      },
    });

    if (!college) {
      return NextResponse.json({ success: false, message: 'College not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: college });
  } catch (err) {
    console.error('Fetch college detail error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch college details' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized. Admin access required.' }, { status: 403 });
    }

    const { id } = params;
    const body = await req.json();
    const parseResult = collegeSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const existing = await prisma.college.findUnique({
      where: { id },
      include: { users: { where: { role: 'COLLEGE', deletedAt: null } } },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'College not found' }, { status: 404 });
    }

    const { name, code, email, phone, address, location, status, username, password } = parseResult.data;

    // Check duplicate name
    if (name !== existing.name) {
      const duplicateName = await prisma.college.findFirst({
        where: { name, id: { not: id }, deletedAt: null },
      });
      if (duplicateName) {
        return NextResponse.json({ success: false, message: 'Another college with this name already exists' }, { status: 409 });
      }
    }

    // Check duplicate username if provided
    if (username) {
      const existingUserWithUsername = await prisma.user.findFirst({
        where: {
          username: { equals: username, mode: 'insensitive' },
          collegeId: { not: id },
          deletedAt: null,
        },
      });
      if (existingUserWithUsername) {
        return NextResponse.json({ success: false, message: 'Username is already taken by another user' }, { status: 409 });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const col = await tx.college.update({
        where: { id },
        data: {
          name,
          code: code || null,
          email: email || null,
          phone: phone || null,
          address: address || null,
          location: location || null,
          status,
        },
      });

      // Update or link college user
      const collegeUser = existing.users[0];
      const userStatus = status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE';

      if (collegeUser) {
        const updateUserData: any = {
          status: userStatus,
        };
        if (username) updateUserData.username = username;
        if (email) updateUserData.email = email;
        if (password) {
          updateUserData.passwordHash = await hashPassword(password);
          updateUserData.mustChangePassword = true;
        }
        await tx.user.update({
          where: { id: collegeUser.id },
          data: updateUserData,
        });
      } else if (username || email) {
        const passwordHash = await hashPassword(password || 'College@123');
        const defaultUsername = (username || code || name.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()).slice(0, 20);
        await tx.user.create({
          data: {
            email: email || `${defaultUsername}@college.visionx.internal`,
            username: defaultUsername,
            passwordHash,
            role: 'COLLEGE',
            collegeId: id,
            status: userStatus,
            mustChangePassword: true,
          },
        });
      }

      return col;
    });

    await createAuditLog({
      user,
      action: 'UPDATE_COLLEGE',
      entity: 'College',
      entityId: id,
      previousValue: existing,
      newValue: updated,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'College updated successfully', data: updated });
  } catch (err: any) {
    console.error('Update college error:', err);
    return NextResponse.json({ success: false, message: err.message || 'Failed to update college' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id } = params;
    const existing = await prisma.college.findUnique({
      where: { id },
      include: {
        _count: { select: { students: { where: { deletedAt: null } } } },
      },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'College not found' }, { status: 404 });
    }

    // Prevent deletion if active students are associated
    if (existing._count.students > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Cannot delete college because ${existing._count.students} active student(s) are associated with it. Please reassign them first or deactivate the college instead.`,
        },
        { status: 400 }
      );
    }

    // Soft delete college and associated college user accounts
    await prisma.$transaction([
      prisma.college.update({
        where: { id },
        data: { deletedAt: new Date(), status: 'INACTIVE' },
      }),
      prisma.user.updateMany({
        where: { collegeId: id, role: 'COLLEGE' },
        data: { deletedAt: new Date(), status: 'INACTIVE' },
      }),
    ]);

    await createAuditLog({
      user,
      action: 'DELETE_COLLEGE',
      entity: 'College',
      entityId: id,
      previousValue: existing,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'College deactivated and deleted successfully' });
  } catch (err) {
    console.error('Delete college error:', err);
    return NextResponse.json({ success: false, message: 'Failed to delete college' }, { status: 500 });
  }
}
