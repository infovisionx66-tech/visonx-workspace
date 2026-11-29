import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdmin, isViewOnly } from '@/lib/permissions';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    if (isAdmin(user)) {
      // Admin Dashboard
      const [
        totalStudents,
        activeStudents,
        completedStudents,
        totalTeachers,
        totalColleges,
        totalInternshipSubjects,
        pendingReviews,
        pendingEvaluations,
        students,
        colleges,
        internshipSubjects,
        recentSubmissions,
        pendingAttendance,
        pendingAttendanceCount,
        pendingEvaluationsList,
      ] = await Promise.all([
        prisma.studentProfile.count({ where: { deletedAt: null } }),
        prisma.studentProfile.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
        prisma.studentProfile.count({ where: { deletedAt: null, status: 'COMPLETED' } }),
        prisma.teacherProfile.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
        prisma.college.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
        prisma.internshipSubject.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
        prisma.submission.count({ where: { status: 'SUBMITTED' } }),
        prisma.evaluation.count({ where: { status: { in: ['DRAFT', 'SUBMITTED'] }, deletedAt: null } }),
        prisma.studentProfile.findMany({
          where: { deletedAt: null },
          select: {
            attendancePercentage: true,
            evaluationScore: true,
            overallProgress: true,
            college: { select: { name: true } },
            internshipSubject: { select: { name: true } },
          },
        }),
        prisma.college.findMany({
          where: { deletedAt: null, status: 'ACTIVE' },
          select: { name: true, _count: { select: { students: true } } },
        }),
        prisma.internshipSubject.findMany({
          where: { deletedAt: null, status: 'ACTIVE' },
          select: { name: true, _count: { select: { students: true } } },
        }),
        prisma.submission.findMany({
          where: { status: 'SUBMITTED' },
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            assignment: { select: { id: true, title: true, maxMarks: true } },
            student: {
              select: {
                id: true,
                name: true,
                universityId: true,
                college: { select: { name: true } },
                internshipSubject: { select: { name: true } },
              },
            },
            versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
          },
        }),
        prisma.attendance.findMany({
          where: { isValidated: false, deletedAt: null },
          orderBy: { date: 'desc' },
          take: 15,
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
          },
        }),
        prisma.attendance.count({ where: { isValidated: false, deletedAt: null } }),
        prisma.evaluation.findMany({
          where: { status: 'SUBMITTED', deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 20,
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
            template: { select: { id: true, name: true } },
            teacher: { select: { id: true, name: true } },
            scores: true,
          },
        }),
      ]);

      const avgAttendance =
        students.length > 0
          ? Math.round(
              (students.reduce((acc, s) => acc + s.attendancePercentage, 0) / students.length) * 10
            ) / 10
          : 0;

      const scoredStudents = students.filter((s) => s.evaluationScore !== null);
      const avgEvaluationScore =
        scoredStudents.length > 0
          ? Math.round(
              (scoredStudents.reduce((acc, s) => acc + (s.evaluationScore || 0), 0) /
                scoredStudents.length) *
                10
            ) / 10
          : 0;

      const studentsByCollege = colleges.map((c) => ({
        name: c.name.length > 20 ? c.name.slice(0, 18) + '...' : c.name,
        count: c._count.students,
      }));

      const studentsBySubject = internshipSubjects.map((s) => ({
        name: s.name,
        count: s._count.students,
      }));

      return NextResponse.json({
        success: true,
        data: {
          role: user.role,
          totalStudents,
          activeStudents,
          completedStudents,
          totalTeachers,
          totalColleges,
          totalInternshipSubjects,
          pendingReviews,
          pendingEvaluations,
          avgAttendance,
          avgEvaluationScore,
          studentsByCollege,
          studentsBySubject,
          recentSubmissions,
          pendingAttendance,
          pendingAttendanceCount,
          pendingEvaluationsList,
        },
      });
    }

    // View-Only: College and College Teacher Dashboard
    if (isViewOnly(user)) {
      const collegeId = user.collegeId;
      if (!collegeId) {
        return NextResponse.json({
          success: true,
          data: {
            role: user.role,
            isViewOnly: true,
            collegeName: user.collegeName || 'Unknown College',
            totalStudents: 0,
            activeStudents: 0,
            completedStudents: 0,
            totalTeachers: 0,
            avgAttendance: 0,
            avgEvaluationScore: 0,
            recentStudents: [],
          },
        });
      }

      const college = await prisma.college.findUnique({
        where: { id: collegeId },
        select: { id: true, name: true, code: true, email: true, phone: true, status: true },
      });

      // Scope student queries for COLLEGE_TEACHER to their corresponding department
      const studentWhere: any = { collegeId, deletedAt: null };
      if (user.role === 'COLLEGE_TEACHER') {
        if (user.collegeSubjectId) {
          studentWhere.collegeSubjectId = user.collegeSubjectId;
        } else if (user.department) {
          studentWhere.collegeSubject = { name: { equals: user.department, mode: 'insensitive' } };
        }
      }

      const [
        totalStudents,
        activeStudents,
        completedStudents,
        totalTeachers,
        students,
      ] = await Promise.all([
        prisma.studentProfile.count({ where: studentWhere }),
        prisma.studentProfile.count({ where: { ...studentWhere, status: 'ACTIVE' } }),
        prisma.studentProfile.count({ where: { ...studentWhere, status: 'COMPLETED' } }),
        prisma.teacherProfile.count({ where: { collegeId, deletedAt: null, status: 'ACTIVE' } }),
        prisma.studentProfile.findMany({
          where: studentWhere,
          select: {
            id: true,
            name: true,
            universityId: true,
            status: true,
            attendancePercentage: true,
            evaluationScore: true,
            overallProgress: true,
            internshipSubject: { select: { name: true } },
            collegeSubject: { select: { name: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 8,
        }),
      ]);

      const avgAttendance =
        students.length > 0
          ? Math.round(
              (students.reduce((acc, s) => acc + s.attendancePercentage, 0) / students.length) * 10
            ) / 10
          : 0;

      const scored = students.filter((s) => s.evaluationScore !== null);
      const avgEvaluationScore =
        scored.length > 0
          ? Math.round(
              (scored.reduce((acc, s) => acc + (s.evaluationScore || 0), 0) / scored.length) * 10
            ) / 10
          : 0;

      return NextResponse.json({
        success: true,
        data: {
          role: user.role,
          isViewOnly: true,
          collegeName: college?.name || user.collegeName || 'College',
          collegeCode: college?.code,
          teacherName: user.name,
          department: user.department,
          totalStudents,
          activeStudents,
          completedStudents,
          totalTeachers,
          avgAttendance,
          avgEvaluationScore,
          recentStudents: students,
        },
      });
    }

    if (user.role === 'TEACHER' && user.teacherProfileId) {
      // Teacher Dashboard
      const teacherId = user.teacherProfileId;
      const [
        assignedStudentsCount,
        activeStudentsCount,
        pendingReviewsCount,
        completedReviewsCount,
        recentSubmissions,
        assignedStudents,
        pendingEvaluationsList,
      ] = await Promise.all([
        prisma.teacherStudent.count({ where: { teacherId } }),
        prisma.studentProfile.count({
          where: {
            teachers: { some: { teacherId } },
            status: 'ACTIVE',
            deletedAt: null,
          },
        }),
        prisma.submission.count({
          where: {
            status: 'SUBMITTED',
            student: { teachers: { some: { teacherId } } },
          },
        }),
        prisma.submissionReview.count({ where: { teacherId } }),
        prisma.submission.findMany({
          where: {
            status: 'SUBMITTED',
            student: { teachers: { some: { teacherId } } },
          },
          take: 5,
          orderBy: { createdAt: 'desc' },
          include: {
            assignment: { select: { title: true, maxMarks: true } },
            student: { select: { id: true, name: true, universityId: true } },
          },
        }),
        prisma.studentProfile.findMany({
          where: {
            teachers: { some: { teacherId } },
            deletedAt: null,
          },
          select: {
            attendancePercentage: true,
            overallProgress: true,
          },
        }),
        prisma.evaluation.findMany({
          where: {
            status: 'SUBMITTED',
            deletedAt: null,
            OR: [
              { teacherId },
              { student: { teachers: { some: { teacherId } } } },
            ],
          },
          take: 15,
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
            template: { select: { id: true, name: true } },
            teacher: { select: { id: true, name: true } },
            scores: true,
          },
        }),
      ]);

      const avgProgress =
        assignedStudents.length > 0
          ? Math.round(
              (assignedStudents.reduce((acc, s) => acc + s.overallProgress, 0) /
                assignedStudents.length) *
                10
            ) / 10
          : 0;

      const avgAttendance =
        assignedStudents.length > 0
          ? Math.round(
              (assignedStudents.reduce((acc, s) => acc + s.attendancePercentage, 0) /
                assignedStudents.length) *
                10
            ) / 10
          : 0;

      return NextResponse.json({
        success: true,
        data: {
          role: user.role,
          assignedStudents: assignedStudentsCount,
          activeStudents: activeStudentsCount,
          pendingReviews: pendingReviewsCount,
          completedReviews: completedReviewsCount,
          avgProgress,
          avgAttendance,
          recentSubmissions,
          pendingEvaluationsCount: pendingEvaluationsList.length,
          pendingEvaluationsList,
        },
      });
    }

    if (user.role === 'STUDENT') {
      let studentProfileId = user.studentProfileId;
      if (!studentProfileId) {
        const p = await prisma.studentProfile.findFirst({
          where: {
            OR: [
              { userId: user.id },
              ...(user.universityId ? [{ universityId: user.universityId }] : []),
            ],
            deletedAt: null,
          },
          select: { id: true },
        });
        studentProfileId = p?.id;
      }

      if (!studentProfileId) {
        return NextResponse.json({ success: false, message: 'Student profile not found' }, { status: 404 });
      }

      // Auto-sync any published track assignments before computing stats
      const studentSubject = await prisma.studentProfile.findUnique({
        where: { id: studentProfileId },
        select: { internshipSubjectId: true },
      });

      if (studentSubject?.internshipSubjectId) {
        const unlinked = await prisma.assignment.findMany({
          where: {
            internshipSubjectId: studentSubject.internshipSubjectId,
            status: 'PUBLISHED',
            deletedAt: null,
            studentAssignments: { none: { studentId: studentProfileId } },
          },
          select: { id: true },
        });

        if (unlinked.length > 0) {
          await prisma.studentAssignment.createMany({
            data: unlinked.map((a) => ({
              assignmentId: a.id,
              studentId: studentProfileId!,
              status: 'PENDING',
            })),
            skipDuplicates: true,
          });
        }
      }

      // Student Dashboard
      const student = await prisma.studentProfile.findUnique({
        where: { id: studentProfileId },
        include: {
          college: true,
          collegeSubject: true,
          internshipSubject: true,
          assignments: {
            include: {
              assignment: {
                select: {
                  id: true,
                  title: true,
                  deadline: true,
                  maxMarks: true,
                },
              },
            },
          },
          submissions: {
            orderBy: { updatedAt: 'desc' },
            take: 5,
            include: {
              assignment: { select: { title: true } },
            },
          },
          evaluations: {
            where: { status: { in: ['PUBLISHED', 'SUBMITTED'] }, deletedAt: null },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      });

      if (!student) {
        return NextResponse.json({ success: false, message: 'Student profile not found' }, { status: 404 });
      }

      const totalAssignments = student.assignments.length;
      const completedAssignments = student.assignments.filter(
        (a) => a.status === 'APPROVED' || a.status === 'COMPLETED'
      ).length;
      const pendingReviews = student.submissions.filter((s) => s.status === 'SUBMITTED').length;

      return NextResponse.json({
        success: true,
        data: {
          role: user.role,
          profile: {
            id: student.id,
            name: student.name,
            universityId: student.universityId,
            college: student.college.name,
            collegeSubject: student.collegeSubject.name,
            internshipSubject: student.internshipSubject.name,
            durationType: student.durationType,
            durationValue: student.durationValue,
            status: student.status,
            startingDate: student.startingDate,
          },
          overallProgress: student.overallProgress,
          attendancePercentage: student.attendancePercentage,
          assignmentCompletionPercentage: student.assignmentCompletionPercentage,
          totalAssignments,
          completedAssignments,
          pendingReviews,
          latestEvaluation: student.evaluations[0] || null,
          recentSubmissions: student.submissions,
        },
      });
    }

    return NextResponse.json({ success: true, data: {} });
  } catch (err) {
    console.error('Fetch dashboard stats error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch dashboard stats' }, { status: 500 });
  }
}
