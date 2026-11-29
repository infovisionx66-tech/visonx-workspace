import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { hasRole, canAccessStudent, isViewOnly, canMutate } from '@/lib/permissions';
import { attendanceRecordSchema, bulkAttendanceSchema, attendanceValidationSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';
import { calculateAttendanceStats, calculateOverallProgress } from '@/lib/calculator';

async function resolveDbUserId(userId?: string): Promise<string> {
  if (userId) {
    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (existing) return existing.id;
  }
  const fallback = await prisma.user.findFirst({
    where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } },
    select: { id: true },
  });
  if (fallback) return fallback.id;
  const anyUser = await prisma.user.findFirst({ select: { id: true } });
  return anyUser?.id || userId || '';
}

async function resolveStudentProfileId(user: any): Promise<string | null> {
  if (user?.studentProfileId) {
    const existing = await prisma.studentProfile.findUnique({
      where: { id: user.studentProfileId },
      select: { id: true },
    });
    if (existing) return existing.id;
  }
  if (user?.id) {
    const byUserId = await prisma.studentProfile.findFirst({
      where: { userId: user.id },
      select: { id: true },
    });
    if (byUserId) return byUserId.id;
  }
  if (user?.email) {
    const byEmail = await prisma.studentProfile.findFirst({
      where: { user: { email: user.email.toLowerCase() } },
      select: { id: true },
    });
    if (byEmail) return byEmail.id;
  }
  if (user?.universityId) {
    const byUniv = await prisma.studentProfile.findFirst({
      where: { universityId: user.universityId },
      select: { id: true },
    });
    if (byUniv) return byUniv.id;
  }
  const first = await prisma.studentProfile.findFirst({
    where: { deletedAt: null },
    select: { id: true },
  });
  return first?.id || null;
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get('studentId');
    const fromDate = searchParams.get('fromDate');
    const toDate = searchParams.get('toDate');
    const status = searchParams.get('status') as any;
    const validationStatus = searchParams.get('validationStatus'); // 'VALIDATED' | 'PENDING' | 'ALL'
    const collegeIdParam = searchParams.get('collegeId');
    const internshipSubjectId = searchParams.get('internshipSubjectId');

    const where: any = { deletedAt: null };

    // Tenant Isolation & Role Filtering
    if (user.role === 'COLLEGE_TEACHER') {
      if (!user.collegeId) {
        return NextResponse.json({ success: true, data: [], stats: null });
      }
      const teacherStudentFilter: any = { collegeId: user.collegeId };
      if (user.collegeSubjectId) {
        teacherStudentFilter.collegeSubjectId = user.collegeSubjectId;
      } else if (user.department) {
        teacherStudentFilter.collegeSubject = { name: { equals: user.department, mode: 'insensitive' } };
      }
      where.student = { ...(where.student || {}), ...teacherStudentFilter };
    } else if (user.role === 'COLLEGE') {
      if (!user.collegeId) {
        return NextResponse.json({ success: true, data: [], stats: null });
      }
      where.student = { ...(where.student || {}), collegeId: user.collegeId };
    } else if (user.role === 'STUDENT') {
      const studentProfileId = await resolveStudentProfileId(user);
      if (!studentProfileId) {
        return NextResponse.json({ success: true, data: [], stats: null });
      }
      where.studentId = studentProfileId;
    } else if (user.role === 'TEACHER' && user.teacherProfileId) {
      if (studentId) {
        const allowed = await canAccessStudent(user, studentId);
        if (!allowed) {
          return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
        }
        where.studentId = studentId;
      } else {
        where.student = {
          OR: [
            { teachers: { some: { teacherId: user.teacherProfileId } } },
            { internshipSubject: { teachers: { some: { teacherId: user.teacherProfileId } } } },
          ],
        };
      }
    } else if (studentId) {
      where.studentId = studentId;
    }

    if (status) where.status = status;
    if (validationStatus === 'PENDING') {
      where.isValidated = false;
    } else if (validationStatus === 'VALIDATED') {
      where.isValidated = true;
    }

    if (!isViewOnly(user) && collegeIdParam) {
      where.student = { ...(where.student || {}), collegeId: collegeIdParam };
    }
    if (internshipSubjectId) {
      where.student = { ...(where.student || {}), internshipSubjectId };
    }

    if (fromDate || toDate) {
      where.date = {};
      if (fromDate) {
        const fromStr = fromDate.split('T')[0];
        where.date.gte = new Date(fromStr + 'T00:00:00.000Z');
      }
      if (toDate) {
        const toStr = toDate.split('T')[0];
        where.date.lte = new Date(toStr + 'T23:59:59.999Z');
      }
    }

    const attendances = await prisma.attendance.findMany({
      where,
      orderBy: { date: 'desc' },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            universityId: true,
            durationType: true,
            durationValue: true,
            college: { select: { id: true, name: true, code: true } },
            internshipSubject: { select: { id: true, name: true } },
          },
        },
        markedBy: {
          select: {
            id: true,
            email: true,
            username: true,
            role: true,
            teacherProfile: { select: { name: true } },
            studentProfile: { select: { name: true } },
          },
        },
        validatedBy: {
          select: {
            id: true,
            email: true,
            username: true,
            role: true,
            teacherProfile: { select: { name: true } },
          },
        },
      },
    });

    let stats = null;
    const resolvedProfileId = user.role === 'STUDENT' ? await resolveStudentProfileId(user) : null;
    const targetStudentId = studentId || resolvedProfileId;
    if (targetStudentId && attendances.length > 0) {
      const student = attendances[0].student;
      stats = calculateAttendanceStats(attendances, student.durationType, student.durationValue);
    }

    return NextResponse.json({ success: true, data: attendances, stats });
  } catch (err) {
    console.error('Fetch attendance error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch attendance' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || isViewOnly(user) || !canMutate(user)) {
      return NextResponse.json(
        { success: false, message: 'Forbidden. View-only accounts cannot modify attendance.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const isStudentUser = user.role === 'STUDENT';
    const dbUserId = await resolveDbUserId(user.id);

    // -------------------------------------------------------------
    // A. STUDENT SELF-ATTENDANCE SUBMISSION
    // -------------------------------------------------------------
    if (isStudentUser) {
      const studentProfileId = await resolveStudentProfileId(user);
      if (!studentProfileId) {
        return NextResponse.json(
          { success: false, message: 'Student profile not found' },
          { status: 400 }
        );
      }

      // Format input as array of records (supports body.records, body.dates, or single body.date)
      let rawRecords: any[] = [];
      if (Array.isArray(body.records)) {
        rawRecords = body.records;
      } else if (Array.isArray(body.dates)) {
        rawRecords = body.dates.map((d: string) => ({
          date: d,
          status: body.status || 'PRESENT',
          checkInTime: body.checkInTime || '09:00 AM',
          checkOutTime: body.checkOutTime || '05:00 PM',
          hoursWorked: body.hoursWorked !== undefined ? Number(body.hoursWorked) : 8,
          remarks: body.remarks || 'Self-reported by student',
        }));
      } else if (body.date) {
        rawRecords = [
          {
            date: body.date,
            status: body.status || 'PRESENT',
            checkInTime: body.checkInTime || '09:00 AM',
            checkOutTime: body.checkOutTime || '05:00 PM',
            hoursWorked: body.hoursWorked !== undefined ? Number(body.hoursWorked) : 8,
            remarks: body.remarks || 'Self-reported by student',
          },
        ];
      }

      if (rawRecords.length === 0) {
        return NextResponse.json(
          { success: false, message: 'Please provide at least one attendance date.' },
          { status: 400 }
        );
      }

      const createdRecords: any[] = [];
      for (const rec of rawRecords) {
        if (!rec.date) continue;
        const cleanDateStr = typeof rec.date === 'string' ? rec.date.split('T')[0] : new Date(rec.date).toISOString().split('T')[0];
        const dateObj = new Date(cleanDateStr + 'T00:00:00.000Z');

        const existingRecord = await prisma.attendance.findUnique({
          where: {
            studentId_date: {
              studentId: studentProfileId,
              date: dateObj,
            },
          },
          select: { id: true, isValidated: true, remarks: true },
        });

        let record;
        if (existingRecord) {
          // If already validated by admin, preserve validated status; otherwise keep awaiting admin sanction
          record = await prisma.attendance.update({
            where: { id: existingRecord.id },
            data: {
              status: rec.status === 'HALF_DAY' ? 'HALF_DAY' : 'PRESENT',
              checkInTime: rec.checkInTime || '09:00 AM',
              checkOutTime: rec.checkOutTime || '05:00 PM',
              hoursWorked: Number(rec.hoursWorked) || 8,
              remarks: rec.remarks ? `[Student Log] ${rec.remarks}` : existingRecord.remarks || '[Student Self-Reported]',
              isValidated: existingRecord.isValidated,
              markedById: dbUserId,
              deletedAt: null,
            },
          });
        } else {
          record = await prisma.attendance.create({
            data: {
              studentId: studentProfileId,
              date: dateObj,
              status: rec.status === 'HALF_DAY' ? 'HALF_DAY' : 'PRESENT',
              checkInTime: rec.checkInTime || '09:00 AM',
              checkOutTime: rec.checkOutTime || '05:00 PM',
              hoursWorked: Number(rec.hoursWorked) || 8,
              remarks: rec.remarks ? `[Student Log] ${rec.remarks}` : '[Student Self-Reported]',
              isValidated: false,
              validatedById: null,
              validatedAt: null,
              markedById: dbUserId,
            },
          });
        }
        createdRecords.push(record);
      }

      // Recalculate stats for this student
      try {
        const studentProfile = await prisma.studentProfile.findUnique({
          where: { id: studentProfileId },
          include: { attendances: { where: { deletedAt: null } } },
        });
        if (studentProfile) {
          const stats = calculateAttendanceStats(
            studentProfile.attendances,
            studentProfile.durationType,
            studentProfile.durationValue
          );
          await prisma.studentProfile.update({
            where: { id: studentProfileId },
            data: { attendancePercentage: stats.attendancePercentage },
          });
        }
      } catch {
        // Safe to ignore if background update fails
      }

      await createAuditLog({
        user,
        action: 'MARK_ATTENDANCE',
        entity: 'Attendance',
        newValue: {
          studentSubmitted: true,
          count: createdRecords.length,
          status: 'PENDING_ADMIN_VALIDATION',
        },
        ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
      });

      return NextResponse.json({
        success: true,
        message: `Attendance submitted for ${createdRecords.length} day(s). Awaiting Admin sanction as Present.`,
        data: createdRecords,
      });
    }

    // -------------------------------------------------------------
    // B. ADMIN & MENTOR ATTENDANCE MARKING (AUTOMATICALLY VALIDATED)
    // -------------------------------------------------------------
    if (!hasRole(user, ['SUPER_ADMIN', 'ADMIN', 'TEACHER'])) {
      return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    }

    if (Array.isArray(body.records)) {
      const parseResult = bulkAttendanceSchema.safeParse(body);
      if (!parseResult.success) {
        return NextResponse.json(
          { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
          { status: 400 }
        );
      }

      const { records } = parseResult.data;
      const affectedStudentIds = new Set<string>();

      for (const rec of records) {
        if (!rec.studentId) continue;
        affectedStudentIds.add(rec.studentId);
        const dateObj = new Date(rec.date);

        // If marked by Admin/Teacher directly, it is validated by default
        const shouldValidate = rec.isValidated !== undefined ? rec.isValidated : true;

        await prisma.attendance.upsert({
          where: {
            studentId_date: {
              studentId: rec.studentId,
              date: dateObj,
            },
          },
          update: {
            status: rec.status,
            checkInTime: rec.checkInTime || null,
            checkOutTime: rec.checkOutTime || null,
            hoursWorked: rec.hoursWorked !== null && rec.hoursWorked !== undefined ? Number(rec.hoursWorked) : null,
            remarks: rec.remarks || null,
            isValidated: shouldValidate,
            validatedById: shouldValidate ? dbUserId : null,
            validatedAt: shouldValidate ? new Date() : null,
            markedById: dbUserId,
            deletedAt: null,
          },
          create: {
            studentId: rec.studentId,
            date: dateObj,
            status: rec.status,
            checkInTime: rec.checkInTime || null,
            checkOutTime: rec.checkOutTime || null,
            hoursWorked: rec.hoursWorked !== null && rec.hoursWorked !== undefined ? Number(rec.hoursWorked) : null,
            remarks: rec.remarks || null,
            isValidated: shouldValidate,
            validatedById: shouldValidate ? dbUserId : null,
            validatedAt: shouldValidate ? new Date() : null,
            markedById: dbUserId,
          },
        });
      }

      // Recalculate attendance stats for each affected student
      for (const stId of Array.from(affectedStudentIds)) {
        const student = await prisma.studentProfile.findUnique({
          where: { id: stId },
          include: {
            attendances: { where: { deletedAt: null } },
            _count: {
              select: { assignments: true },
            },
          },
        });

        if (student) {
          const stats = calculateAttendanceStats(
            student.attendances,
            student.durationType,
            student.durationValue
          );

          const approvedAssignments = await prisma.studentAssignment.count({
            where: { studentId: stId, status: 'APPROVED' },
          });

          const progress = calculateOverallProgress({
            attendancePercentage: stats.attendancePercentage,
            totalAssignments: student._count.assignments,
            completedAssignments: approvedAssignments,
            evaluationScorePercentage: student.evaluationScore,
          });

          await prisma.studentProfile.update({
            where: { id: stId },
            data: {
              attendancePercentage: stats.attendancePercentage,
              overallProgress: progress.overallProgress,
              status: progress.isEligibleForCompletion ? 'COMPLETED' : student.status,
            },
          });
        }
      }

      await createAuditLog({
        user,
        action: 'BULK_MARK_ATTENDANCE',
        entity: 'Attendance',
        newValue: { recordCount: records.length, date: body.date },
        ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
      });

      return NextResponse.json({
        success: true,
        message: `Attendance updated for ${records.length} student record(s)`,
      });
    } else {
      // Single record
      const parseResult = attendanceRecordSchema.safeParse(body);
      if (!parseResult.success) {
        return NextResponse.json(
          { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
          { status: 400 }
        );
      }

      const rec = parseResult.data;
      if (!rec.studentId) {
        return NextResponse.json({ success: false, message: 'Student ID is required' }, { status: 400 });
      }

      const dateObj = new Date(rec.date);
      const shouldValidate = rec.isValidated !== undefined ? rec.isValidated : true;

      const record = await prisma.attendance.upsert({
        where: {
          studentId_date: {
            studentId: rec.studentId,
            date: dateObj,
          },
        },
        update: {
          status: rec.status,
          checkInTime: rec.checkInTime || null,
          checkOutTime: rec.checkOutTime || null,
          hoursWorked: rec.hoursWorked !== null && rec.hoursWorked !== undefined ? Number(rec.hoursWorked) : null,
          remarks: rec.remarks || null,
          isValidated: shouldValidate,
          validatedById: shouldValidate ? dbUserId : null,
          validatedAt: shouldValidate ? new Date() : null,
          markedById: dbUserId,
          deletedAt: null,
        },
        create: {
          studentId: rec.studentId,
          date: dateObj,
          status: rec.status,
          checkInTime: rec.checkInTime || null,
          checkOutTime: rec.checkOutTime || null,
          hoursWorked: rec.hoursWorked !== null && rec.hoursWorked !== undefined ? Number(rec.hoursWorked) : null,
          remarks: rec.remarks || null,
          isValidated: shouldValidate,
          validatedById: shouldValidate ? dbUserId : null,
          validatedAt: shouldValidate ? new Date() : null,
          markedById: dbUserId,
        },
      });

      const allStudentRecords = await prisma.attendance.findMany({
        where: { studentId: rec.studentId, deletedAt: null },
      });
      const student = await prisma.studentProfile.findUnique({
        where: { id: rec.studentId },
        include: { _count: { select: { assignments: true } } },
      });

      if (student) {
        const stats = calculateAttendanceStats(
          allStudentRecords,
          student.durationType,
          student.durationValue
        );

        const approvedAssignments = await prisma.studentAssignment.count({
          where: { studentId: rec.studentId, status: 'APPROVED' },
        });

        const progress = calculateOverallProgress({
          attendancePercentage: stats.attendancePercentage,
          totalAssignments: student._count.assignments,
          completedAssignments: approvedAssignments,
          evaluationScorePercentage: student.evaluationScore,
        });

        await prisma.studentProfile.update({
          where: { id: rec.studentId },
          data: {
            attendancePercentage: stats.attendancePercentage,
            overallProgress: progress.overallProgress,
            status: progress.isEligibleForCompletion ? 'COMPLETED' : student.status,
          },
        });
      }

      await createAuditLog({
        user,
        action: 'MARK_ATTENDANCE',
        entity: 'Attendance',
        entityId: record.id,
        newValue: rec,
        ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
      });

      return NextResponse.json({ success: true, message: 'Attendance recorded', data: record });
    }
  } catch (err) {
    console.error('Record attendance error:', err);
    return NextResponse.json({ success: false, message: 'Failed to record attendance' }, { status: 500 });
  }
}

// -------------------------------------------------------------
// C. ADMIN VALIDATION OF STUDENT-SUBMITTED ATTENDANCE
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
    const parseResult = attendanceValidationSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { attendanceIds, action, status, remarks } = parseResult.data;
    const affectedStudentIds = new Set<string>();
    const dbUserId = await resolveDbUserId(user.id);

    for (const id of attendanceIds) {
      const existing = await prisma.attendance.findUnique({
        where: { id },
        select: { id: true, studentId: true, remarks: true },
      });
      if (!existing) continue;

      affectedStudentIds.add(existing.studentId);

      if (action === 'VALIDATE' || action === 'SANCTION') {
        // Admin approves / sanctions student attendance as Present
        await prisma.attendance.update({
          where: { id },
          data: {
            status: status || 'PRESENT',
            isValidated: true,
            validatedById: dbUserId,
            validatedAt: new Date(),
            remarks: remarks || existing.remarks ? `${existing.remarks || ''} [Sanctioned by ${user.name}]`.trim() : `Sanctioned by ${user.name}`,
          },
        });
      } else if (action === 'REJECT' || action === 'MARK_ABSENT') {
        // Admin marks unvalidated day as Absent
        await prisma.attendance.update({
          where: { id },
          data: {
            status: 'ABSENT',
            hoursWorked: 0,
            isValidated: true, // Marked as resolved/reviewed
            validatedById: dbUserId,
            validatedAt: new Date(),
            remarks: remarks ? `[Rejected / Not Sanctioned] ${remarks}` : '[Not Sanctioned by Admin]',
          },
        });
      }
    }

    // Recompute stats for all affected students
    for (const stId of Array.from(affectedStudentIds)) {
      const student = await prisma.studentProfile.findUnique({
        where: { id: stId },
        include: {
          attendances: { where: { deletedAt: null } },
          _count: { select: { assignments: true } },
        },
      });

      if (student) {
        const stats = calculateAttendanceStats(
          student.attendances,
          student.durationType,
          student.durationValue
        );

        const approvedAssignments = await prisma.studentAssignment.count({
          where: { studentId: stId, status: 'APPROVED' },
        });

        const progress = calculateOverallProgress({
          attendancePercentage: stats.attendancePercentage,
          totalAssignments: student._count.assignments,
          completedAssignments: approvedAssignments,
          evaluationScorePercentage: student.evaluationScore,
        });

        await prisma.studentProfile.update({
          where: { id: stId },
          data: {
            attendancePercentage: stats.attendancePercentage,
            overallProgress: progress.overallProgress,
            status: progress.isEligibleForCompletion ? 'COMPLETED' : student.status,
          },
        });
      }
    }

    await createAuditLog({
      user,
      action: 'BULK_MARK_ATTENDANCE',
      entity: 'Attendance',
      newValue: { validatedCount: attendanceIds.length, action },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({
      success: true,
      message: `Successfully updated and validated ${attendanceIds.length} attendance record(s)`,
    });
  } catch (err) {
    console.error('Validation attendance error:', err);
    return NextResponse.json({ success: false, message: 'Failed to validate attendance' }, { status: 500 });
  }
}
