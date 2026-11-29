import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { isAdmin, isViewOnly } from '@/lib/permissions';
import { collegeSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    const { searchParams } = new URL(req.url);
    const activeOnly = searchParams.get('activeOnly') === 'true';

    const where: any = { deletedAt: null };
    if (activeOnly) {
      where.status = 'ACTIVE';
    }

    // Tenant Isolation: If College or College Teacher, restrict strictly to their own college
    if (user && isViewOnly(user)) {
      if (!user.collegeId) {
        return NextResponse.json({ success: true, data: [] });
      }
      where.id = user.collegeId;
    }

    const colleges = await prisma.college.findMany({
      where,
      orderBy: { name: 'asc' },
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
            user: { select: { username: true, email: true, status: true } },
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

    return NextResponse.json({ success: true, data: colleges });
  } catch (err) {
    console.error('Fetch colleges error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch colleges' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized. Admin access required.' }, { status: 403 });
    }

    const body = await req.json();
    const parseResult = collegeSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { name, code, email, phone, address, location, status, username, password } = parseResult.data;

    const existingName = await prisma.college.findFirst({
      where: { name, deletedAt: null },
    });
    if (existingName) {
      return NextResponse.json({ success: false, message: 'A college with this name already exists' }, { status: 409 });
    }

    // Default username if not supplied
    const collegeUsername = (
      username ||
      code?.toLowerCase().replace(/[^a-z0-9]/g, '') ||
      name.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 15)
    ).trim();

    // Check if username is taken in User table
    if (collegeUsername) {
      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [
            { username: { equals: collegeUsername, mode: 'insensitive' as const } },
            ...(email ? [{ email: { equals: email.toLowerCase(), mode: 'insensitive' as const } }] : []),
          ],
          deletedAt: null,
        },
      });
      if (existingUser) {
        return NextResponse.json(
          { success: false, message: 'Username or email is already taken by another account.' },
          { status: 409 }
        );
      }
    }

    // Transaction to create College and User credentials
    const initialPassword = password || 'College@123';
    const passwordHash = await hashPassword(initialPassword);

    const result = await prisma.$transaction(async (tx) => {
      const col = await tx.college.create({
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

      // Create login User account for this College
      const collegeEmail = email || `${collegeUsername}@college.visionx.internal`;
      const colUser = await tx.user.create({
        data: {
          email: collegeEmail,
          username: collegeUsername,
          passwordHash,
          role: 'COLLEGE',
          collegeId: col.id,
          status: status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
          mustChangePassword: true,
        },
      });

      return { college: col, user: colUser };
    });

    await createAuditLog({
      user,
      action: 'CREATE_COLLEGE_WITH_CREDENTIALS',
      entity: 'College',
      entityId: result.college.id,
      newValue: {
        collegeName: result.college.name,
        username: collegeUsername,
        status,
      },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({
      success: true,
      message: 'College created successfully with login credentials.',
      data: {
        ...result.college,
        username: collegeUsername,
        temporaryPasswordNotice: password ? undefined : 'Default temporary password assigned',
      },
    });
  } catch (err: any) {
    console.error('Create college error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to create college' },
      { status: 500 }
    );
  }
}
