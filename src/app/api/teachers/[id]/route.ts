import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdmin, isViewOnly } from '@/lib/permissions';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { id } = params;
    const teacher = await prisma.teacherProfile.findUnique({
      where: { id, deletedAt: null },
      include: {
        college: { select: { id: true, name: true, code: true, status: true } },
        user: { select: { id: true, username: true, email: true, status: true, lastLoginAt: true } },
        assignedStudents: {
          include: {
            student: {
              include: {
                college: true,
                collegeSubject: true,
                internshipSubject: true,
              },
            },
          },
        },
        assignedSubjects: {
          include: {
            internshipSubject: true,
          },
        },
        createdAssignments: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!teacher) {
      return NextResponse.json({ success: false, message: 'Teacher not found' }, { status: 404 });
    }

    // Tenant Isolation
    if (isViewOnly(user)) {
      if (teacher.collegeId !== user.collegeId) {
        return NextResponse.json({ success: false, message: 'Forbidden. You do not have permission to view teachers from another college.' }, { status: 403 });
      }
    } else if (!isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    return NextResponse.json({ success: true, data: teacher });
  } catch (err) {
    console.error('Fetch teacher error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch teacher' }, { status: 500 });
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

    const existing = await prisma.teacherProfile.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Teacher not found' }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const prof = await tx.teacherProfile.update({
        where: { id },
        data: {
          name: body.name || undefined,
          phone: body.phone !== undefined ? body.phone : undefined,
          department: body.department !== undefined ? body.department : undefined,
          collegeId: body.collegeId !== undefined ? body.collegeId : undefined,
          status: body.status || undefined,
        },
        include: {
          college: true,
          user: true,
        },
      });

      // Update linked user if collegeId or status changed
      if (body.collegeId || body.status) {
        await tx.user.update({
          where: { id: existing.userId },
          data: {
            collegeId: body.collegeId !== undefined ? body.collegeId : undefined,
            status: body.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
          },
        });
      }

      return prof;
    });

    await createAuditLog({
      user,
      action: 'ADMIN_UPDATE_TEACHER',
      entity: 'TeacherProfile',
      entityId: id,
      previousValue: existing,
      newValue: updated,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Teacher profile updated', data: updated });
  } catch (err) {
    console.error('Update teacher error:', err);
    return NextResponse.json({ success: false, message: 'Failed to update teacher' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id } = params;
    const existing = await prisma.teacherProfile.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Teacher not found' }, { status: 404 });
    }

    await prisma.$transaction([
      prisma.teacherProfile.update({
        where: { id },
        data: { deletedAt: new Date(), status: 'INACTIVE' },
      }),
      prisma.user.update({
        where: { id: existing.userId },
        data: { status: 'INACTIVE', deletedAt: new Date() },
      }),
    ]);

    await createAuditLog({
      user,
      action: 'ADMIN_DELETE_TEACHER',
      entity: 'TeacherProfile',
      entityId: id,
      previousValue: existing,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Teacher deactivated and deleted' });
  } catch (err) {
    console.error('Delete teacher error:', err);
    return NextResponse.json({ success: false, message: 'Failed to delete teacher' }, { status: 500 });
  }
}
