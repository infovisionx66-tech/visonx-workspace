import { describe, it, expect } from 'vitest';
import {
  calculateAttendanceStats,
  calculateEvaluationGrade,
  calculateOverallProgress,
} from '@/lib/calculator';

describe('ERP Calculation Utilities Tests', () => {
  describe('Attendance Calculations', () => {
    it('should correctly calculate DAYS attendance percentage', () => {
      const records = [
        { status: 'PRESENT' as const },
        { status: 'PRESENT' as const },
        { status: 'PRESENT' as const },
        { status: 'ABSENT' as const },
        { status: 'HALF_DAY' as const }, // 0.5 present
      ];

      // Scheduled = 3 + 1 + 1 = 5
      // Effective present = 3 + 0.5 = 3.5
      // 3.5 / 5 * 100 = 70%
      const stats = calculateAttendanceStats(records, 'DAYS', 30);
      expect(stats.presentCount).toBe(3);
      expect(stats.absentCount).toBe(1);
      expect(stats.halfDayCount).toBe(1);
      expect(stats.attendancePercentage).toBe(70);
    });

    it('should correctly calculate HOURS attendance percentage', () => {
      const records = [
        { status: 'PRESENT' as const, hoursWorked: 8 },
        { status: 'PRESENT' as const, hoursWorked: 8 },
        { status: 'PRESENT' as const, hoursWorked: 8 },
      ];
      // Total hours = 24. Target = 120.
      // 24 / 120 * 100 = 20%
      const stats = calculateAttendanceStats(records, 'HOURS', 120);
      expect(stats.totalHoursWorked).toBe(24);
      expect(stats.attendancePercentage).toBe(20);
    });

    it('should distinguish present days validated by admin from unvalidated self-reported days', () => {
      const records = [
        { status: 'PRESENT' as const, isValidated: true },
        { status: 'PRESENT' as const, isValidated: true },
        { status: 'PRESENT' as const, isValidated: false }, // self-reported, not validated by admin
        { status: 'ABSENT' as const, isValidated: true },
      ];
      // 2 validated present, 1 unvalidated (treated as absent until validated), 1 explicit absent
      // Total scheduled = 4
      // Effective present = 2
      // 2 / 4 * 100 = 50%
      const stats = calculateAttendanceStats(records, 'DAYS', 30);
      expect(stats.presentCount).toBe(2);
      expect(stats.unvalidatedCount).toBe(1);
      expect(stats.absentCount).toBe(2);
      expect(stats.attendancePercentage).toBe(50);
    });
  });

  describe('Evaluation Grading Rules', () => {
    it('should award correct letter grades based on percentage', () => {
      expect(calculateEvaluationGrade(95)).toBe('A+');
      expect(calculateEvaluationGrade(84)).toBe('A');
      expect(calculateEvaluationGrade(74)).toBe('B');
      expect(calculateEvaluationGrade(65)).toBe('C');
      expect(calculateEvaluationGrade(52)).toBe('D');
      expect(calculateEvaluationGrade(45)).toBe('F');
    });
  });

  describe('Completion Rule Engine', () => {
    it('should flag student as completed when all rules are satisfied', () => {
      const progress = calculateOverallProgress({
        attendancePercentage: 88,
        totalAssignments: 10,
        completedAssignments: 9, // 90%
        evaluationScorePercentage: 85,
        rules: {
          minAttendancePercent: 80,
          minAssignmentCompletionPercent: 80,
          requireEvaluation: true,
        },
      });

      expect(progress.isEligibleForCompletion).toBe(true);
      expect(progress.completionReasons.length).toBe(0);
      expect(progress.overallProgress).toBeGreaterThan(80);
    });

    it('should prevent completion if attendance is below threshold', () => {
      const progress = calculateOverallProgress({
        attendancePercentage: 72, // below 80%
        totalAssignments: 10,
        completedAssignments: 10,
        evaluationScorePercentage: 90,
      });

      expect(progress.isEligibleForCompletion).toBe(false);
      expect(progress.completionReasons.some((r) => r.includes('Attendance below minimum'))).toBe(true);
    });
  });
});
