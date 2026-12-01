import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canAccessStudent } from '@/lib/permissions';
import { generateEvaluationPdf } from '@/lib/reports';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get('studentId') || (user.role === 'STUDENT' ? user.studentProfileId : null);
    const format = searchParams.get('format');

    if (!studentId) {
      return NextResponse.json({ success: false, message: 'Student ID is required' }, { status: 400 });
    }

    const allowed = await canAccessStudent(user, studentId);
    if (!allowed) {
      return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    }

    const evaluation = await prisma.evaluation.findFirst({
      where: {
        studentId,
        deletedAt: null,
        ...(user.role === 'STUDENT' ? { status: { in: ['PUBLISHED', 'SUBMITTED'] } } : {}),
      },
      include: {
        student: {
          include: {
            college: true,
            collegeSubject: true,
            internshipSubject: true,
          },
        },
        template: true,
        teacher: true,
        scores: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!evaluation) {
      return NextResponse.json(
        { success: false, message: 'No published evaluation found for this student' },
        { status: 404 }
      );
    }

    const reportNumber = `EDQ-EVL-${evaluation.student.universityId}-${Date.now().toString().slice(-6)}`;

    const reportData = {
      reportNumber,
      generatedAt: evaluation.evaluatedAt || new Date(),
      student: {
        name: evaluation.student.name,
        universityId: evaluation.student.universityId,
        collegeName: evaluation.student.college.name,
        collegeSubject: evaluation.student.collegeSubject.name,
        internshipSubject: evaluation.student.internshipSubject.name,
        startingDate: evaluation.student.startingDate,
        durationType: evaluation.student.durationType as 'HOURS' | 'DAYS',
        durationValue: evaluation.student.durationValue,
      },
      teacherName: evaluation.teacher.name,
      templateName: evaluation.template.name,
      totalScore: evaluation.totalScore,
      maxPossibleScore: evaluation.maxPossibleScore,
      percentage: evaluation.percentage,
      grade: evaluation.grade || 'A',
      teacherComments: evaluation.teacherComments,
      finalRemarks: evaluation.finalRemarks,
      categories: evaluation.scores.map((s) => ({
        categoryName: s.categoryName,
        score: s.score,
        maxScore: s.maxScore,
        comments: s.comments,
      })),
    };

    if (format === 'pdf') {
      const isDownload = searchParams.get('download') === 'true';
      const disposition = isDownload ? 'attachment' : 'inline';
      const doc = generateEvaluationPdf(reportData);
      const pdfBuffer = Buffer.from(doc.output('arraybuffer'));

      return new NextResponse(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `${disposition}; filename="Evaluation_Report_${evaluation.student.universityId}.pdf"`,
          'Content-Length': String(pdfBuffer.length),
          'Cache-Control': 'no-store',
        },
      });
    }

    return NextResponse.json({ success: true, data: reportData });
  } catch (err) {
    console.error('Evaluation report error:', err);
    return NextResponse.json({ success: false, message: 'Failed to generate evaluation report' }, { status: 500 });
  }
}
