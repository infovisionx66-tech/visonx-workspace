import { describe, it, expect } from 'vitest';
import { calculateAttendanceStats } from '@/lib/calculator';

describe('Attendance Student Submission & Admin Validation Flow', () => {
  it('treats student self-submitted attendance (isValidated: false) as unvalidated/absent for official compliance', () => {
    const rawAttendances = [
      {
        id: '1',
        studentId: 'st-1',
        date: new Date('2026-11-01'),
        status: 'PRESENT' as const,
        hoursWorked: 8,
        isValidated: false, // Student self-submitted, pending admin review
      },
      {
        id: '2',
        studentId: 'st-1',
        date: new Date('2026-11-02'),
        status: 'PRESENT' as const,
        hoursWorked: 8,
        isValidated: false, // Student self-submitted, pending admin review
      },
    ];

    const stats = calculateAttendanceStats(rawAttendances, 'DAYS', 10);

    // Both should be flagged as unvalidated, and NOT count as validated present days
    expect(stats.unvalidatedCount).toBe(2);
    expect(stats.presentCount).toBe(0);
    expect(stats.absentCount).toBe(2); // Counted as absent until validated
    expect(stats.attendancePercentage).toBe(0);
  });

  it('updates presentCount and attendance percentage once Admin validates the submissions', () => {
    const attendancesAfterAdminValidation = [
      {
        id: '1',
        studentId: 'st-1',
        date: new Date('2026-11-01'),
        status: 'PRESENT' as const,
        hoursWorked: 8,
        isValidated: true, // Admin approved
        validatedById: 'admin-1',
      },
      {
        id: '2',
        studentId: 'st-1',
        date: new Date('2026-11-02'),
        status: 'PRESENT' as const,
        hoursWorked: 8,
        isValidated: true, // Admin approved
        validatedById: 'admin-1',
      },
      {
        id: '3',
        studentId: 'st-1',
        date: new Date('2026-11-03'),
        status: 'PRESENT' as const,
        hoursWorked: 8,
        isValidated: false, // Still pending
      },
      {
        id: '4',
        studentId: 'st-1',
        date: new Date('2026-11-04'),
        status: 'ABSENT' as const,
        hoursWorked: 0,
        isValidated: true, // Admin rejected/marked absent
      },
    ];

    const stats = calculateAttendanceStats(attendancesAfterAdminValidation, 'DAYS', 10);

    expect(stats.presentCount).toBe(2); // 2 days validated by admin
    expect(stats.unvalidatedCount).toBe(1); // 1 day pending
    expect(stats.absentCount).toBe(2); // 1 absent + 1 unvalidated
    // 2 validated present out of 4 total logged scheduled units = 50%
    expect(stats.attendancePercentage).toBe(50);
  });

  it('correctly tracks hours worked when validated', () => {
    const attendances = [
      {
        id: '1',
        studentId: 'st-1',
        date: new Date('2026-11-01'),
        status: 'PRESENT' as const,
        hoursWorked: 8,
        isValidated: true,
      },
      {
        id: '2',
        studentId: 'st-1',
        date: new Date('2026-11-02'),
        status: 'HALF_DAY' as const,
        hoursWorked: 4,
        isValidated: true,
      },
      {
        id: '3',
        studentId: 'st-1',
        date: new Date('2026-11-03'),
        status: 'PRESENT' as const,
        hoursWorked: 8,
        isValidated: false, // Not validated yet: hours should not count
      },
    ];

    const stats = calculateAttendanceStats(attendances, 'HOURS', 100);

    expect(stats.presentCount).toBe(1);
    expect(stats.halfDayCount).toBe(1);
    expect(stats.unvalidatedCount).toBe(1);
    expect(stats.totalHoursWorked).toBe(12); // Only validated hours (8 + 4)
    expect(stats.attendancePercentage).toBe(12); // 12 / 100 * 100
  });

  it('validates batch action SANCTION using attendanceValidationSchema', async () => {
    const { attendanceValidationSchema } = await import('@/validations');

    const validSanctionPayload = {
      attendanceIds: ['att-1', 'att-2', 'att-3'],
      action: 'SANCTION' as const,
      remarks: 'Approved all present dates',
    };

    const parseResult = attendanceValidationSchema.safeParse(validSanctionPayload);
    expect(parseResult.success).toBe(true);
    if (parseResult.success) {
      expect(parseResult.data.action).toBe('SANCTION');
      expect(parseResult.data.attendanceIds).toHaveLength(3);
    }
  });
});
