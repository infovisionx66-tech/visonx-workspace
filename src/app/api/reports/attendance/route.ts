import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canAccessStudent } from '@/lib/permissions';
import { calculateAttendanceStats } from '@/lib/calculator';
import { generateAttendancePdf } from '@/lib/reports';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get('studentId') || (user.role === 'STUDENT' ? user.studentProfileId : null);
    const format = searchParams.get('format'); // 'pdf' or 'json'

    if (!studentId) {
      return NextResponse.json({ success: false, message: 'Student ID is required' }, { status: 400 });
    }

    const allowed = await canAccessStudent(user, studentId);
    if (!allowed) {
      return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    }

    const student = await prisma.studentProfile.findUnique({
      where: { id: studentId, deletedAt: null },
      include: {
        college: true,
        collegeSubject: true,
        internshipSubject: true,
        attendances: {
          where: { deletedAt: null },
          orderBy: { date: 'asc' },
        },
      },
    });

    if (!student) {
      return NextResponse.json({ success: false, message: 'Student not found' }, { status: 404 });
    }

    const stats = calculateAttendanceStats(student.attendances, student.durationType, student.durationValue);
    const reportNumber = `EDQ-ATT-${student.universityId}-${Date.now().toString().slice(-6)}`;

    const reportData = {
      reportNumber,
      generatedAt: new Date(),
      student: {
        name: student.name,
        universityId: student.universityId,
        collegeName: student.college.name,
        collegeSubject: student.collegeSubject.name,
        internshipSubject: student.internshipSubject.name,
        startingDate: student.startingDate,
        durationType: student.durationType as 'HOURS' | 'DAYS',
        durationValue: student.durationValue,
      },
      totalRecords: stats.totalRecords,
      presentCount: stats.presentCount,
      unvalidatedCount: stats.unvalidatedCount,
      absentCount: stats.absentCount,
      leaveCount: stats.leaveCount,
      attendancePercentage: stats.attendancePercentage,
      records: student.attendances.map((a) => ({
        date: a.date,
        status: a.status,
        isValidated: a.isValidated,
        hoursWorked: a.hoursWorked,
        remarks: a.remarks,
      })),
    };

    if (format === 'pdf') {
      const isDownload = searchParams.get('download') === 'true';
      const disposition = isDownload ? 'attachment' : 'inline';
      const doc = generateAttendancePdf(reportData);
      const pdfBuffer = Buffer.from(doc.output('arraybuffer'));

      return new NextResponse(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `${disposition}; filename="Attendance_Report_${student.universityId}.pdf"`,
          'Content-Length': String(pdfBuffer.length),
          'Cache-Control': 'no-store',
        },
      });
    }

    return NextResponse.json({ success: true, data: reportData });
  } catch (err) {
    console.error('Attendance report error:', err);
    return NextResponse.json({ success: false, message: 'Failed to generate attendance report' }, { status: 500 });
  }
}
