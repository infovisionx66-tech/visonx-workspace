import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdmin } from '@/lib/permissions';
import { createAuditLog } from '@/lib/audit';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id: teacherId } = params;
    const body = await req.json();
    const { studentIds, subjectIds } = body;

    const teacher = await prisma.teacherProfile.findUnique({ where: { id: teacherId } });
    if (!teacher) {
      return NextResponse.json({ success: false, message: 'Teacher not found' }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      if (Array.isArray(studentIds)) {
        await tx.teacherStudent.deleteMany({ where: { teacherId } });
        if (studentIds.length > 0) {
          await tx.teacherStudent.createMany({
            data: studentIds.map((sId: string) => ({
              teacherId,
              studentId: sId,
              assignedById: user.id,
            })),
          });
        }
      }

      if (Array.isArray(subjectIds)) {
        await tx.teacherInternshipSubject.deleteMany({ where: { teacherId } });
        if (subjectIds.length > 0) {
          await tx.teacherInternshipSubject.createMany({
            data: subjectIds.map((subId: string) => ({
              teacherId,
              internshipSubjectId: subId,
            })),
          });
        }
      }
    });

    await createAuditLog({
      user,
      action: 'ADMIN_REASSIGN_TEACHER',
      entity: 'TeacherProfile',
      entityId: teacherId,
      newValue: { studentIds, subjectIds },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Teacher assignments updated successfully' });
  } catch (err) {
    console.error('Teacher assignment update error:', err);
    return NextResponse.json({ success: false, message: 'Failed to update assignments' }, { status: 500 });
  }
}
