import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasRole } from '@/lib/permissions';
import { createAuditLog } from '@/lib/audit';
import { calculateAttendanceStats, calculateOverallProgress } from '@/lib/calculator';

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !hasRole(user, ['SUPER_ADMIN', 'ADMIN', 'TEACHER'])) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id } = params;
    const body = await req.json();

    const existing = await prisma.attendance.findUnique({
      where: { id },
      include: { student: true },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'Attendance record not found' }, { status: 404 });
    }

    const updated = await prisma.attendance.update({
      where: { id },
      data: {
        status: body.status || undefined,
        checkInTime: body.checkInTime !== undefined ? body.checkInTime : undefined,
        checkOutTime: body.checkOutTime !== undefined ? body.checkOutTime : undefined,
        hoursWorked: body.hoursWorked !== undefined ? parseFloat(body.hoursWorked) : undefined,
        remarks: body.remarks !== undefined ? body.remarks : undefined,
        markedById: user.id,
      },
    });

    // Recalculate student attendance
    const allStudentRecords = await prisma.attendance.findMany({
      where: { studentId: existing.studentId, deletedAt: null },
    });

    const student = await prisma.studentProfile.findUnique({
      where: { id: existing.studentId },
      include: { _count: { select: { assignments: true } } },
    });

    if (student) {
      const stats = calculateAttendanceStats(
        allStudentRecords,
        student.durationType,
        student.durationValue
      );

      const approvedAssignments = await prisma.studentAssignment.count({
        where: { studentId: existing.studentId, status: 'APPROVED' },
      });

      const progress = calculateOverallProgress({
        attendancePercentage: stats.attendancePercentage,
        totalAssignments: student._count.assignments,
        completedAssignments: approvedAssignments,
        evaluationScorePercentage: student.evaluationScore,
      });

      await prisma.studentProfile.update({
        where: { id: existing.studentId },
        data: {
          attendancePercentage: stats.attendancePercentage,
          overallProgress: progress.overallProgress,
          status: progress.isEligibleForCompletion ? 'COMPLETED' : student.status,
        },
      });
    }

    await createAuditLog({
      user,
      action: 'EDIT_ATTENDANCE',
      entity: 'Attendance',
      entityId: id,
      previousValue: existing,
      newValue: updated,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Attendance updated successfully', data: updated });
  } catch (err) {
    console.error('Update attendance error:', err);
    return NextResponse.json({ success: false, message: 'Failed to update attendance' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { id } = params;
    const existing = await prisma.attendance.findUnique({
      where: { id },
      include: { student: true },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'Record not found' }, { status: 404 });
    }

    // Permission check: Admins & Mentors can delete any record; students can only cancel their own pending/unvalidated submission
    const isStaff = hasRole(user, ['SUPER_ADMIN', 'ADMIN', 'TEACHER']);
    const isOwnPendingRecord =
      user.role === 'STUDENT' &&
      !existing.isValidated &&
      (user.studentProfileId === existing.studentId || user.id === existing.student?.userId);

    if (!isStaff && !isOwnPendingRecord) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized to delete this attendance record' },
        { status: 403 }
      );
    }

    await prisma.attendance.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await createAuditLog({
      user,
      action: 'DELETE_ATTENDANCE',
      entity: 'Attendance',
      entityId: id,
      previousValue: existing,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Attendance record deleted' });
  } catch (err) {
    console.error('Delete attendance error:', err);
    return NextResponse.json({ success: false, message: 'Failed to delete attendance' }, { status: 500 });
  }
}
