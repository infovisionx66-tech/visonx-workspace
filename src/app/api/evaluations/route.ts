import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasRole, canEvaluateStudent, isViewOnly } from '@/lib/permissions';
import { evaluationSchema, bulkEvaluationApprovalSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';
import { calculateEvaluationGrade, calculateOverallProgress } from '@/lib/calculator';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get('studentId');

    const where: any = { deletedAt: null };

    // Student can see their own evaluation (any status: PUBLISHED, SUBMITTED, REOPENED, DRAFT)
    if (user.role === 'STUDENT') {
      where.studentId = user.studentProfileId;
      where.status = { in: ['PUBLISHED', 'SUBMITTED', 'REOPENED', 'DRAFT'] };
    } else if (user.role === 'TEACHER' && user.teacherProfileId) {
      if (studentId) {
        where.studentId = studentId;
      } else {
        where.OR = [
          { teacherId: user.teacherProfileId },
          { student: { teachers: { some: { teacherId: user.teacherProfileId } } } },
        ];
      }
    } else if (studentId) {
      where.studentId = studentId;
    }

    const evaluations = await prisma.evaluation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            universityId: true,
            college: { select: { name: true } },
            internshipSubject: { select: { name: true } },
          },
        },
        template: true,
        teacher: { select: { id: true, name: true } },
        scores: true,
      },
    });

    return NextResponse.json({ success: true, data: evaluations });
  } catch (err) {
    console.error('Fetch evaluations error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch evaluations' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const isStudent = user.role === 'STUDENT';
    const isStaff = hasRole(user, ['SUPER_ADMIN', 'ADMIN', 'TEACHER']);

    if (!isStudent && !isStaff) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const body = await req.json();

    // If student is entering report details, enforce their own studentId and force status to SUBMITTED
    if (isStudent) {
      if (!user.studentProfileId) {
        return NextResponse.json({ success: false, message: 'Student profile not associated' }, { status: 400 });
      }
      body.studentId = user.studentProfileId;
      body.status = 'SUBMITTED';
    }

    const parseResult = evaluationSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    let { studentId, templateId, scores, teacherComments, finalRemarks, status } = parseResult.data;

    if (isStaff) {
      const allowed = await canEvaluateStudent(user, studentId);
      if (!allowed) {
        return NextResponse.json(
          { success: false, message: 'Forbidden. You are not assigned to evaluate this student.' },
          { status: 403 }
        );
      }
    } else {
      // Force student submission status to SUBMITTED
      status = 'SUBMITTED';
    }

    // Determine teacher profile ID
    let teacherId = user.teacherProfileId;
    if (!teacherId) {
      // Check if student has an assigned teacher
      const assignedTeacher = await prisma.teacherStudent.findFirst({
        where: { studentId },
        select: { teacherId: true },
      });
      if (assignedTeacher) {
        teacherId = assignedTeacher.teacherId;
      } else {
        const anyTeacher = await prisma.teacherProfile.findFirst({ where: { deletedAt: null } });
        if (anyTeacher) {
          teacherId = anyTeacher.id;
        } else {
          const anyCollege = await prisma.college.findFirst({ where: { deletedAt: null } });
          const adminProfile = await prisma.teacherProfile.create({
            data: {
              userId: user.id,
              name: 'Academic Administration',
              collegeId: anyCollege?.id || null,
              department: 'Academic Operations',
            },
          });
          teacherId = adminProfile.id;
        }
      }
    }

    // Calculate score metrics
    const totalScore = scores.reduce((sum, s) => sum + s.score, 0);
    const maxPossibleScore = scores.reduce((sum, s) => sum + s.maxScore, 0);
    const percentage = maxPossibleScore > 0 ? Math.round((totalScore / maxPossibleScore) * 1000) / 10 : 0;
    const grade = calculateEvaluationGrade(percentage);

    // Upsert evaluation record sequentially
    const evalRecord = await prisma.evaluation.upsert({
      where: {
        studentId_templateId: {
          studentId,
          templateId,
        },
      },
      update: {
        teacherId,
        status,
        totalScore,
        maxPossibleScore,
        percentage,
        grade,
        teacherComments: teacherComments || null,
        finalRemarks: finalRemarks || null,
        evaluatedAt: status === 'PUBLISHED' ? new Date() : undefined,
        deletedAt: null,
      },
      create: {
        studentId,
        templateId,
        teacherId,
        status,
        totalScore,
        maxPossibleScore,
        percentage,
        grade,
        teacherComments: teacherComments || null,
        finalRemarks: finalRemarks || null,
        evaluatedAt: status === 'PUBLISHED' ? new Date() : null,
      },
    });

    // Update scores
    await prisma.evaluationScore.deleteMany({ where: { evaluationId: evalRecord.id } });
    await prisma.evaluationScore.createMany({
      data: scores.map((s) => ({
        evaluationId: evalRecord.id,
        categoryName: s.categoryName,
        score: s.score,
        maxScore: s.maxScore,
        comments: s.comments || null,
      })),
    });

    // If published directly by teacher/admin, update student profile evaluation score and overall completion
    if (status === 'PUBLISHED') {
      const student = await prisma.studentProfile.findUnique({
        where: { id: studentId },
        include: {
          _count: { select: { assignments: true } },
        },
      });

      if (student) {
        const approvedAssignments = await prisma.studentAssignment.count({
          where: { studentId, status: 'APPROVED' },
        });

        const progress = calculateOverallProgress({
          attendancePercentage: student.attendancePercentage,
          totalAssignments: student._count.assignments,
          completedAssignments: approvedAssignments,
          evaluationScorePercentage: percentage,
        });

        await prisma.studentProfile.update({
          where: { id: studentId },
          data: {
            evaluationScore: percentage,
            overallProgress: progress.overallProgress,
            status: progress.isEligibleForCompletion ? 'COMPLETED' : student.status,
            completionDate: progress.isEligibleForCompletion ? new Date() : undefined,
          },
        });
      }
    }

    await createAuditLog({
      user,
      action: isStudent ? 'STUDENT_SUBMIT_EVALUATION' : status === 'PUBLISHED' ? 'PUBLISH_EVALUATION' : 'SUBMIT_EVALUATION',
      entity: 'Evaluation',
      entityId: evalRecord.id,
      newValue: { studentId, totalScore, percentage, grade, status },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({
      success: true,
      message: isStudent
        ? 'Evaluation report content submitted successfully! Awaiting administrator approval.'
        : `Evaluation ${status === 'PUBLISHED' ? 'published' : 'saved'} successfully (Grade: ${grade}, ${percentage}%)`,
      data: evalRecord,
    });
  } catch (err) {
    console.error('Submit evaluation error:', err);
    return NextResponse.json({ success: false, message: 'Failed to submit evaluation' }, { status: 500 });
  }
}

// -------------------------------------------------------------
// ADMIN / TEACHER BULK APPROVAL OF EVALUATIONS
// -------------------------------------------------------------
export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || isViewOnly(user) || !hasRole(user, ['SUPER_ADMIN', 'ADMIN', 'TEACHER'])) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized. Admin or Mentor access required.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parseResult = bulkEvaluationApprovalSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { evaluationIds, action, finalRemarks } = parseResult.data;

    const evaluations = await prisma.evaluation.findMany({
      where: { id: { in: evaluationIds }, deletedAt: null },
      include: {
        student: {
          include: {
            _count: { select: { assignments: true } },
          },
        },
      },
    });

    if (evaluations.length === 0) {
      return NextResponse.json(
        { success: false, message: 'No matching evaluation records found to process' },
        { status: 404 }
      );
    }

    let processedCount = 0;

    for (const ev of evaluations) {
      if (action === 'APPROVE') {
        // Set evaluation to PUBLISHED
        await prisma.evaluation.update({
          where: { id: ev.id },
          data: {
            status: 'PUBLISHED',
            evaluatedAt: new Date(),
            ...(finalRemarks ? { finalRemarks } : {}),
          },
        });

        // Recalculate student overall progress
        if (ev.student) {
          const approvedAssignments = await prisma.studentAssignment.count({
            where: { studentId: ev.studentId, status: 'APPROVED' },
          });

          const progress = calculateOverallProgress({
            attendancePercentage: ev.student.attendancePercentage,
            totalAssignments: ev.student._count.assignments,
            completedAssignments: approvedAssignments,
            evaluationScorePercentage: ev.percentage,
          });

          await prisma.studentProfile.update({
            where: { id: ev.studentId },
            data: {
              evaluationScore: ev.percentage,
              overallProgress: progress.overallProgress,
              status: progress.isEligibleForCompletion ? 'COMPLETED' : ev.student.status,
              completionDate: progress.isEligibleForCompletion ? new Date() : undefined,
            },
          });
        }
      } else {
        // REJECT or REOPEN
        const defaultRejectNote =
          action === 'REJECT'
            ? 'Evaluation report rejected. Please review feedback, adjust your report content, and resubmit.'
            : 'Evaluation reopened for revision.';

        await prisma.evaluation.update({
          where: { id: ev.id },
          data: {
            status: 'REOPENED',
            finalRemarks: finalRemarks?.trim() || defaultRejectNote,
          },
        });

        // If student had previous evaluation score, reset it
        if (ev.student && ev.student.evaluationScore !== null) {
          const approvedAssignments = await prisma.studentAssignment.count({
            where: { studentId: ev.studentId, status: 'APPROVED' },
          });

          const progress = calculateOverallProgress({
            attendancePercentage: ev.student.attendancePercentage,
            totalAssignments: ev.student._count.assignments,
            completedAssignments: approvedAssignments,
            evaluationScorePercentage: null,
          });

          await prisma.studentProfile.update({
            where: { id: ev.studentId },
            data: {
              evaluationScore: null,
              overallProgress: progress.overallProgress,
              status: 'ACTIVE',
            },
          });
        }
      }

      processedCount++;
    }

    await createAuditLog({
      user,
      action: `BULK_${action}_EVALUATIONS`,
      entity: 'Evaluation',
      entityId: evaluationIds[0],
      newValue: { count: processedCount, action, evaluationIds },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({
      success: true,
      message:
        action === 'APPROVE'
          ? `Successfully approved and published ${processedCount} evaluation report(s)!`
          : `Successfully updated ${processedCount} evaluation report(s) to ${action}.`,
    });
  } catch (err) {
    console.error('Bulk evaluation approval error:', err);
    return NextResponse.json(
      { success: false, message: 'Failed to process bulk evaluation approval' },
      { status: 500 }
    );
  }
}
