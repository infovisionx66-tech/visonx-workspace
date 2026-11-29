import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canAccessStudent, isAdmin } from '@/lib/permissions';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { id } = params;

    // IDOR verification
    const allowed = await canAccessStudent(user, id);
    if (!allowed) {
      return NextResponse.json(
        { success: false, message: 'Forbidden. You do not have permission to access this student record.' },
        { status: 403 }
      );
    }

    const student = await prisma.studentProfile.findUnique({
      where: { id, deletedAt: null },
      include: {
        user: { select: { id: true, email: true, status: true, lastLoginAt: true } },
        college: true,
        collegeSubject: true,
        internshipSubject: true,
        teachers: {
          include: {
            teacher: { select: { id: true, name: true, department: true } },
          },
        },
        attendances: {
          where: { deletedAt: null },
          orderBy: { date: 'desc' },
        },
        assignments: {
          include: {
            assignment: {
              include: {
                teacher: { select: { id: true, name: true } },
              },
            },
          },
          orderBy: { assignedAt: 'desc' },
        },
        submissions: {
          include: {
            assignment: { select: { id: true, title: true, maxMarks: true } },
            versions: { orderBy: { versionNumber: 'desc' } },
            reviews: {
              include: {
                teacher: { select: { id: true, name: true } },
              },
              orderBy: { reviewedAt: 'desc' },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        evaluations: {
          where: {
            deletedAt: null,
            ...(user.role === 'STUDENT' ? { status: 'PUBLISHED' } : {}),
          },
          include: {
            template: true,
            teacher: { select: { id: true, name: true } },
            scores: true,
          },
        },
        reports: {
          orderBy: { generatedAt: 'desc' },
        },
      },
    });

    if (!student) {
      return NextResponse.json({ success: false, message: 'Student profile not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: student });
  } catch (err) {
    console.error('Fetch student profile error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch student profile' }, { status: 500 });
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

    const existing = await prisma.studentProfile.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Student not found' }, { status: 404 });
    }

    const updated = await prisma.studentProfile.update({
      where: { id },
      data: {
        name: body.name || undefined,
        collegeId: body.collegeId || undefined,
        collegeSubjectId: body.collegeSubjectId || undefined,
        internshipSubjectId: body.internshipSubjectId || undefined,
        status: body.status || undefined,
        durationType: body.durationType || undefined,
        durationValue: body.durationValue ? parseInt(body.durationValue) : undefined,
      },
    });

    await createAuditLog({
      user,
      action: 'ADMIN_UPDATE_STUDENT',
      entity: 'StudentProfile',
      entityId: id,
      previousValue: existing,
      newValue: updated,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Student profile updated', data: updated });
  } catch (err) {
    console.error('Update student error:', err);
    return NextResponse.json({ success: false, message: 'Failed to update student' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id } = params;
    const existing = await prisma.studentProfile.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'Student not found' }, { status: 404 });
    }

    // Soft delete profile and set user status to INACTIVE
    await prisma.$transaction([
      prisma.studentProfile.update({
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
      action: 'ADMIN_DELETE_STUDENT',
      entity: 'StudentProfile',
      entityId: id,
      previousValue: existing,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Student account deactivated and deleted' });
  } catch (err) {
    console.error('Delete student error:', err);
    return NextResponse.json({ success: false, message: 'Failed to delete student' }, { status: 500 });
  }
}
