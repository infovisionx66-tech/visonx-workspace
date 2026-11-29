import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasRole, isAdmin } from '@/lib/permissions';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { id } = params;
    const assignment = await prisma.assignment.findUnique({
      where: { id, deletedAt: null },
      include: {
        internshipSubject: true,
        teacher: { select: { id: true, name: true, phone: true } },
        studentAssignments: {
          include: {
            student: { select: { id: true, name: true, universityId: true } },
          },
        },
        submissions: {
          include: {
            student: { select: { id: true, name: true, universityId: true } },
            versions: { orderBy: { versionNumber: 'desc' } },
            reviews: {
              include: { teacher: { select: { id: true, name: true } } },
              orderBy: { reviewedAt: 'desc' },
            },
          },
        },
      },
    });

    if (!assignment) {
      return NextResponse.json({ success: false, message: 'Assignment not found' }, { status: 404 });
    }

    // If student, filter submissions and assignments to only their own
    if (user.role === 'STUDENT') {
      let studentProfileId = user.studentProfileId;
      if (!studentProfileId) {
        const profile = await prisma.studentProfile.findFirst({
          where: {
            OR: [
              { userId: user.id },
              ...(user.universityId ? [{ universityId: user.universityId }] : []),
            ],
            deletedAt: null,
          },
          select: { id: true, internshipSubjectId: true },
        });
        studentProfileId = profile?.id;
      }

      if (studentProfileId) {
        let studentAssigned = assignment.studentAssignments.some(
          (sa) => sa.studentId === studentProfileId
        );

        // If not explicitly assigned, auto-enroll if assignment belongs to student's track
        if (!studentAssigned) {
          const studentProfile = await prisma.studentProfile.findUnique({
            where: { id: studentProfileId },
            select: { internshipSubjectId: true },
          });

          if (studentProfile?.internshipSubjectId === assignment.internshipSubjectId) {
            const newSa = await prisma.studentAssignment.create({
              data: {
                assignmentId: assignment.id,
                studentId: studentProfileId,
                status: 'PENDING',
              },
              include: {
                student: { select: { id: true, name: true, universityId: true } },
              },
            });
            assignment.studentAssignments.push(newSa);
            studentAssigned = true;
          }
        }

        if (!studentAssigned) {
          return NextResponse.json(
            { success: false, message: 'You are not assigned to this assignment' },
            { status: 403 }
          );
        }

        assignment.submissions = assignment.submissions.filter(
          (s) => s.studentId === studentProfileId
        );
        assignment.studentAssignments = assignment.studentAssignments.filter(
          (sa) => sa.studentId === studentProfileId
        );
      }
    }

    return NextResponse.json({ success: true, data: assignment });
  } catch (err) {
    console.error('Fetch assignment error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch assignment' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !hasRole(user, ['SUPER_ADMIN', 'ADMIN', 'TEACHER'])) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id } = params;
    const body = await req.json();

    const existing = await prisma.assignment.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Assignment not found' }, { status: 404 });
    }

    if (user.role === 'TEACHER' && existing.teacherId !== user.teacherProfileId && !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    }

    const updated = await prisma.assignment.update({
      where: { id },
      data: {
        title: body.title || undefined,
        description: body.description || undefined,
        question: body.question || undefined,
        instructions: body.instructions !== undefined ? body.instructions : undefined,
        maxMarks: body.maxMarks ? parseFloat(body.maxMarks) : undefined,
        deadline: body.deadline ? new Date(body.deadline) : undefined,
        status: body.status || undefined,
      },
    });

    await createAuditLog({
      user,
      action: 'UPDATE_ASSIGNMENT',
      entity: 'Assignment',
      entityId: id,
      previousValue: existing,
      newValue: updated,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Assignment updated', data: updated });
  } catch (err) {
    console.error('Update assignment error:', err);
    return NextResponse.json({ success: false, message: 'Failed to update assignment' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id } = params;
    const existing = await prisma.assignment.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Assignment not found' }, { status: 404 });
    }

    await prisma.assignment.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });

    await createAuditLog({
      user,
      action: 'DELETE_ASSIGNMENT',
      entity: 'Assignment',
      entityId: id,
      previousValue: existing,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Assignment deleted' });
  } catch (err) {
    console.error('Delete assignment error:', err);
    return NextResponse.json({ success: false, message: 'Failed to delete assignment' }, { status: 500 });
  }
}
