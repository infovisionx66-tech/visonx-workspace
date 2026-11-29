import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdmin, hasRole } from '@/lib/permissions';
import { assignmentSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const internshipSubjectId = searchParams.get('internshipSubjectId');
    const status = searchParams.get('status');

    const where: any = { deletedAt: null };
    if (internshipSubjectId) where.internshipSubjectId = internshipSubjectId;
    if (status) where.status = status;

    // Student sees their assigned assignments or published assignments in their track
    if (user.role === 'STUDENT') {
      let studentProfileId = user.studentProfileId;
      let subjectId: string | undefined;

      const profile = await prisma.studentProfile.findFirst({
        where: {
          OR: [
            ...(studentProfileId ? [{ id: studentProfileId }] : []),
            { userId: user.id },
            ...(user.universityId ? [{ universityId: user.universityId }] : []),
          ],
          deletedAt: null,
        },
        select: { id: true, internshipSubjectId: true },
      });

      if (profile) {
        studentProfileId = profile.id;
        subjectId = profile.internshipSubjectId;
      }

      if (studentProfileId) {
        // Automatically ensure any published assignment for this student's subject track
        // has a StudentAssignment record for this student so they can submit work and see status
        if (subjectId) {
          const trackAssignments = await prisma.assignment.findMany({
            where: {
              internshipSubjectId: subjectId,
              status: 'PUBLISHED',
              deletedAt: null,
              studentAssignments: { none: { studentId: studentProfileId } },
            },
            select: { id: true },
          });

          if (trackAssignments.length > 0) {
            await prisma.studentAssignment.createMany({
              data: trackAssignments.map((a) => ({
                assignmentId: a.id,
                studentId: studentProfileId!,
                status: 'PENDING',
              })),
              skipDuplicates: true,
            });
          }
        }

        where.studentAssignments = {
          some: { studentId: studentProfileId },
        };
      }
    } else if (user.role === 'TEACHER' && user.teacherProfileId) {
      where.OR = [
        { teacherId: user.teacherProfileId },
        {
          internshipSubject: {
            teachers: { some: { teacherId: user.teacherProfileId } },
          },
        },
      ];
    }

    const assignments = await prisma.assignment.findMany({
      where,
      orderBy: { deadline: 'asc' },
      include: {
        internshipSubject: { select: { id: true, name: true } },
        teacher: { select: { id: true, name: true } },
        studentAssignments: {
          where: user.role === 'STUDENT' && user.studentProfileId ? { studentId: user.studentProfileId } : undefined,
          select: {
            studentId: true,
            status: true,
            assignedAt: true,
          },
        },
        _count: {
          select: {
            studentAssignments: true,
            submissions: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, data: assignments });
  } catch (err) {
    console.error('Fetch assignments error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch assignments' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !hasRole(user, ['SUPER_ADMIN', 'ADMIN', 'TEACHER'])) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const body = await req.json();
    const parseResult = assignmentSchema.safeParse(body);

    if (!parseResult.success) {
      const fieldErrors = parseResult.error.flatten().fieldErrors;
      const formattedErrors = Object.entries(fieldErrors)
        .map(([field, errs]) => `${field}: ${(errs || []).join(', ')}`)
        .join('; ');
      console.warn('Assignment validation failed:', formattedErrors, body);
      return NextResponse.json(
        {
          success: false,
          message: `Validation failed: ${formattedErrors}`,
          errors: fieldErrors,
        },
        { status: 400 }
      );
    }

    const {
      title,
      description,
      question,
      instructions,
      type,
      internshipSubjectId,
      maxMarks,
      startDate,
      deadline,
      status,
      assignTo,
      studentIds,
      attachmentUrl,
      attachmentName,
    } = parseResult.data;

    let teacherId = user.teacherProfileId;
    if (isAdmin(user) && (body.teacherId || parseResult.data.teacherId)) {
      teacherId = body.teacherId || parseResult.data.teacherId;
    }

    if (!teacherId) {
      // Find default teacher for this subject or fallback
      const subjectTeacher = await prisma.teacherInternshipSubject.findFirst({
        where: { internshipSubjectId },
      });
      teacherId = subjectTeacher?.teacherId;
    }

    if (!teacherId) {
      const anyTeacher = await prisma.teacherProfile.findFirst({ where: { deletedAt: null } });
      teacherId = anyTeacher?.id;
    }

    // If still no teacher profile found and user is Admin, ensure an Admin Mentor profile exists
    if (!teacherId && isAdmin(user)) {
      let adminTeacher = await prisma.teacherProfile.findFirst({
        where: { userId: user.id, deletedAt: null },
      });
      if (!adminTeacher) {
        const anyCollege = await prisma.college.findFirst({ where: { deletedAt: null } });
        adminTeacher = await prisma.teacherProfile.create({
          data: {
            userId: user.id,
            name: user.name || 'Institutional Administrator / Academic Lead',
            collegeId: anyCollege?.id || null,
            department: 'Academic Administration',
          },
        });
      }
      teacherId = adminTeacher?.id;
    }

    if (!teacherId) {
      return NextResponse.json(
        { success: false, message: 'No teacher found to associate with assignment' },
        { status: 400 }
      );
    }

    // Determine target students
    let targetStudentIds: string[] = [];
    if (assignTo === 'ALL_STUDENTS') {
      const allStudents = await prisma.studentProfile.findMany({
        where: { deletedAt: null },
        select: { id: true },
      });
      targetStudentIds = allStudents.map((s) => s.id);
    } else if (assignTo === 'ALL_SUBJECT') {
      const studentsInSubject = await prisma.studentProfile.findMany({
        where: { internshipSubjectId, deletedAt: null },
        select: { id: true },
      });
      targetStudentIds = studentsInSubject.map((s) => s.id);
    } else if (studentIds && studentIds.length > 0) {
      targetStudentIds = studentIds;
    }

    const created = await prisma.assignment.create({
      data: {
        title,
        description,
        question,
        instructions: instructions || null,
        type,
        internshipSubjectId,
        teacherId,
        maxMarks,
        startDate: new Date(startDate),
        deadline: new Date(deadline),
        status,
        attachmentUrl: attachmentUrl || null,
        attachmentName: attachmentName || null,
      },
    });

    if (targetStudentIds.length > 0) {
      await prisma.studentAssignment.createMany({
        data: targetStudentIds.map((stId) => ({
          assignmentId: created.id,
          studentId: stId,
          status: 'PENDING',
        })),
      });
    }

    const assignment = created;

    await createAuditLog({
      user,
      action: 'CREATE_ASSIGNMENT',
      entity: 'Assignment',
      entityId: assignment.id,
      newValue: { title, maxMarks, deadline, targetCount: targetStudentIds.length },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({
      success: true,
      message: `Assignment created and distributed to ${targetStudentIds.length} student(s)`,
      data: assignment,
    });
  } catch (err) {
    console.error('Create assignment error:', err);
    return NextResponse.json({ success: false, message: 'Failed to create assignment' }, { status: 500 });
  }
}
