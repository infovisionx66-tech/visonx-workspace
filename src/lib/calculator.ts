import { AttendanceStatus, DurationType } from '@/types';

export interface AttendanceRecordLike {
  status: AttendanceStatus;
  hoursWorked?: number | null;
  isValidated?: boolean;
}

export interface AttendanceStats {
  totalRecords: number;
  presentCount: number;
  unvalidatedCount: number;
  absentCount: number;
  leaveCount: number;
  holidayCount: number;
  halfDayCount: number;
  totalHoursWorked: number;
  attendancePercentage: number;
}

export function calculateAttendanceStats(
  records: AttendanceRecordLike[],
  durationType: DurationType = 'DAYS',
  targetDuration: number = 30
): AttendanceStats {
  let presentCount = 0;
  let unvalidatedCount = 0;
  let absentCount = 0;
  let leaveCount = 0;
  let holidayCount = 0;
  let halfDayCount = 0;
  let totalHoursWorked = 0;

  for (const record of records) {
    // If explicitly unvalidated by admin (student self-reported awaiting review)
    if (record.isValidated === false) {
      unvalidatedCount++;
      absentCount++; // Unvalidated entries count as absent for official compliance
      continue;
    }

    switch (record.status) {
      case 'PRESENT':
        presentCount++;
        break;
      case 'ABSENT':
        absentCount++;
        break;
      case 'LEAVE':
        leaveCount++;
        break;
      case 'HOLIDAY':
        holidayCount++;
        break;
      case 'HALF_DAY':
        halfDayCount++;
        break;
    }
    if (record.hoursWorked) {
      totalHoursWorked += record.hoursWorked;
    }
  }

  const effectivePresentDays = presentCount + halfDayCount * 0.5;
  const scheduledDays = presentCount + absentCount + halfDayCount;

  let attendancePercentage = 0;
  if (durationType === 'DAYS') {
    if (scheduledDays > 0) {
      attendancePercentage = Math.min(100, Math.round((effectivePresentDays / scheduledDays) * 1000) / 10);
    } else if (records.length === 0) {
      attendancePercentage = 0;
    }
  } else {
    // HOURS
    if (targetDuration > 0) {
      attendancePercentage = Math.min(100, Math.round((totalHoursWorked / targetDuration) * 1000) / 10);
    }
  }

  return {
    totalRecords: records.length,
    presentCount,
    unvalidatedCount,
    absentCount,
    leaveCount,
    holidayCount,
    halfDayCount,
    totalHoursWorked: Math.round(totalHoursWorked * 10) / 10,
    attendancePercentage,
  };
}

export function calculateEvaluationGrade(percentage: number): string {
  if (percentage >= 90) return 'A+';
  if (percentage >= 80) return 'A';
  if (percentage >= 70) return 'B';
  if (percentage >= 60) return 'C';
  if (percentage >= 50) return 'D';
  return 'F';
}

export interface ProgressSummary {
  attendancePercentage: number;
  assignmentCompletionPercentage: number;
  evaluationScorePercentage: number;
  overallProgress: number;
  isEligibleForCompletion: boolean;
  completionReasons: string[];
}

export interface CompletionRules {
  minAttendancePercent?: number;
  minAssignmentCompletionPercent?: number;
  requireEvaluation?: boolean;
}

export function calculateOverallProgress({
  attendancePercentage,
  totalAssignments,
  completedAssignments,
  evaluationScorePercentage,
  rules = {
    minAttendancePercent: 80,
    minAssignmentCompletionPercent: 80,
    requireEvaluation: true,
  },
}: {
  attendancePercentage: number;
  totalAssignments: number;
  completedAssignments: number;
  evaluationScorePercentage: number | null;
  rules?: CompletionRules;
}): ProgressSummary {
  const assignmentCompletionPercentage =
    totalAssignments > 0
      ? Math.min(100, Math.round((completedAssignments / totalAssignments) * 1000) / 10)
      : 100;

  const evalScore = evaluationScorePercentage ?? 0;

  // Weighted calculation:
  // Attendance: 30%
  // Assignments: 40%
  // Evaluation: 30%
  const overall = Math.round(
    attendancePercentage * 0.3 +
      assignmentCompletionPercentage * 0.4 +
      evalScore * 0.3
  );

  const completionReasons: string[] = [];
  const minAttendance = rules.minAttendancePercent ?? 80;
  const minAssignment = rules.minAssignmentCompletionPercent ?? 80;

  if (attendancePercentage < minAttendance) {
    completionReasons.push(`Attendance below minimum ${minAttendance}% (current: ${attendancePercentage}%)`);
  }
  if (assignmentCompletionPercentage < minAssignment) {
    completionReasons.push(
      `Assignments below minimum ${minAssignment}% (current: ${assignmentCompletionPercentage}%)`
    );
  }
  if (rules.requireEvaluation && evaluationScorePercentage === null) {
    completionReasons.push('Final evaluation not yet completed');
  }

  const isEligibleForCompletion = completionReasons.length === 0;

  return {
    attendancePercentage,
    assignmentCompletionPercentage,
    evaluationScorePercentage: evalScore,
    overallProgress: Math.min(100, Math.max(0, overall)),
    isEligibleForCompletion,
    completionReasons,
  };
}
