import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canReviewSubmission } from '@/lib/permissions';
import { submissionReviewSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';
import { calculateOverallProgress } from '@/lib/calculator';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { id } = params;
    const allowed = await canReviewSubmission(user, id);
    if (!allowed) {
      return NextResponse.json(
        { success: false, message: 'Forbidden. You do not have permission to review this submission.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parseResult = submissionReviewSchema.safeParse({ ...body, submissionId: id });

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { marks, feedback: rawFeedback, action } = parseResult.data;

    const submission = await prisma.submission.findUnique({
      where: { id },
      include: {
        assignment: true,
        student: true,
      },
    });

    if (!submission) {
      return NextResponse.json({ success: false, message: 'Submission not found' }, { status: 404 });
    }

    // Default friendly feedback if empty or not provided
    let feedback = rawFeedback?.trim();
    if (!feedback) {
      if (action === 'APPROVED') {
        feedback = 'Submission approved by evaluator. Good work!';
      } else if (action === 'REVISION_REQUESTED') {
        feedback = 'Revision requested. Please review instructions and submit an updated PDF version.';
      } else if (action === 'REJECTED') {
        feedback = 'Submission rejected. Please review task requirements and consult your instructor.';
      } else {
        feedback = 'Review completed.';
      }
    }

    // Determine target submission status
    let submissionStatus: 'APPROVED' | 'REJECTED' | 'REVISION_REQUIRED' = 'APPROVED';
    let assignmentStudentStatus: 'APPROVED' | 'REVISION_REQUIRED' | 'SUBMITTED' = 'APPROVED';

    if (action === 'REVISION_REQUESTED') {
      submissionStatus = 'REVISION_REQUIRED';
      assignmentStudentStatus = 'REVISION_REQUIRED';
    } else if (action === 'REJECTED') {
      submissionStatus = 'REJECTED';
      assignmentStudentStatus = 'REVISION_REQUIRED';
    }

    // Resolve marks according to action and input
    let finalMarks: number | null = null;
    if (marks !== undefined && marks !== null) {
      finalMarks = marks;
    } else if (action === 'APPROVED') {
      finalMarks = submission.marks ?? submission.assignment.maxMarks;
    } else {
      finalMarks = null;
    }

    // Resolve teacher profile for reviewer (ensures Administrator is never blocked)
    let teacherId = user.teacherProfileId;
    if (!teacherId) {
      const anyTeacher = await prisma.teacherProfile.findFirst({ where: { deletedAt: null } });
      if (anyTeacher) {
        teacherId = anyTeacher.id;
      } else {
        const anyCollege = await prisma.college.findFirst({ where: { deletedAt: null } });
        const adminProfile = await prisma.teacherProfile.create({
          data: {
            userId: user.id,
            name: user.name || 'System Administrator',
            collegeId: anyCollege?.id || null,
            department: 'Academic Administration',
          },
        });
        teacherId = adminProfile.id;
      }
    }

    // 1. Update submission
    await prisma.submission.update({
      where: { id },
      data: {
        status: submissionStatus,
        marks: finalMarks,
        feedback,
        reviewedAt: new Date(),
        reviewedById: user.id,
      },
    });

    // 2. Create Review Record
    await prisma.submissionReview.create({
      data: {
        submissionId: id,
        teacherId,
        versionNumber: submission.currentVersion,
        marks: finalMarks,
        feedback,
        action,
      },
    });

    // 3. Update current version record comment
    const latestVersion = await prisma.submissionVersion.findFirst({
      where: { submissionId: id, versionNumber: submission.currentVersion },
    });
    if (latestVersion) {
      await prisma.submissionVersion.update({
        where: { id: latestVersion.id },
        data: {
          status: submissionStatus,
          teacherComment: feedback,
        },
      });
    }

    // 4. Update student assignment status
    await prisma.studentAssignment.updateMany({
      where: {
        assignmentId: submission.assignmentId,
        studentId: submission.studentId,
      },
      data: { status: assignmentStudentStatus },
    });

    // 5. Recalculate student assignment progress
    const totalAssignments = await prisma.studentAssignment.count({
      where: { studentId: submission.studentId },
    });
    const approvedAssignments = await prisma.studentAssignment.count({
      where: {
        studentId: submission.studentId,
        status: 'APPROVED',
      },
    });

    const currentStudent = await prisma.studentProfile.findUnique({
      where: { id: submission.studentId },
    });

    if (currentStudent) {
      const progress = calculateOverallProgress({
        attendancePercentage: currentStudent.attendancePercentage,
        totalAssignments,
        completedAssignments: approvedAssignments,
        evaluationScorePercentage: currentStudent.evaluationScore,
      });

      await prisma.studentProfile.update({
        where: { id: submission.studentId },
        data: {
          assignmentCompletionPercentage: progress.assignmentCompletionPercentage,
          overallProgress: progress.overallProgress,
          status: progress.isEligibleForCompletion
            ? 'COMPLETED'
            : currentStudent.status === 'COMPLETED'
            ? 'ACTIVE'
            : currentStudent.status,
        },
      });
    }

    await createAuditLog({
      user,
      action: `REVIEW_SUBMISSION_${action}`,
      entity: 'Submission',
      entityId: id,
      newValue: { marks: finalMarks, feedback, action },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({
      success: true,
      message: `Submission review saved: ${action}`,
    });
  } catch (err) {
    console.error('Review submission error:', err);
    return NextResponse.json({ success: false, message: 'Failed to save review' }, { status: 500 });
  }
}
