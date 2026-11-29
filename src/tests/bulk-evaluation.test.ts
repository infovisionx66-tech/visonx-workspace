import { describe, it, expect } from 'vitest';
import { bulkEvaluationApprovalSchema, evaluationSchema } from '@/validations';
import { calculateOverallProgress, calculateEvaluationGrade } from '@/lib/calculator';

describe('Evaluation Student Submission & Admin Bulk Approval Flow', () => {
  it('validates student evaluation report submission schema', () => {
    const studentSubmission = {
      studentId: 'student-profile-123',
      templateId: 'tmpl-web-dev',
      status: 'SUBMITTED',
      teacherComments: 'Implemented Full Stack Microservices with Next.js, Prisma, and PostgreSQL.',
      finalRemarks: 'Successfully fulfilled all learning goals, mastered database indexing and security.',
      scores: [
        {
          categoryName: 'System Architecture & Code Quality',
          score: 88,
          maxScore: 100,
          comments: 'Followed modular clean architecture, DRY principles, and full typing.',
        },
        {
          categoryName: 'Problem Solving & Implementation',
          score: 92,
          maxScore: 100,
          comments: 'Resolved Neon database connection pool contention with sequential Prisma queries.',
        },
      ],
    };

    const parseResult = evaluationSchema.safeParse(studentSubmission);
    expect(parseResult.success).toBe(true);
    if (parseResult.success) {
      expect(parseResult.data.status).toBe('SUBMITTED');
      expect(parseResult.data.teacherComments).toContain('Microservices');
      expect(parseResult.data.scores.length).toBe(2);
    }
  });

  it('validates admin bulk evaluation approval schema', () => {
    // Valid approval payload
    const validApproval = {
      evaluationIds: ['eval-1', 'eval-2', 'eval-3'],
      action: 'APPROVE',
      finalRemarks: 'Bulk approved by Academic Administration.',
    };

    const result = bulkEvaluationApprovalSchema.safeParse(validApproval);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.evaluationIds.length).toBe(3);
      expect(result.data.action).toBe('APPROVE');
    }

    // Invalid approval payload (empty IDs array)
    const invalidApproval = {
      evaluationIds: [],
      action: 'APPROVE',
    };

    const invalidResult = bulkEvaluationApprovalSchema.safeParse(invalidApproval);
    expect(invalidResult.success).toBe(false);
  });

  it('calculates proper grades for student evaluation percentages', () => {
    expect(calculateEvaluationGrade(95)).toBe('A+');
    expect(calculateEvaluationGrade(85)).toBe('A');
    expect(calculateEvaluationGrade(75)).toBe('B');
    expect(calculateEvaluationGrade(65)).toBe('C');
    expect(calculateEvaluationGrade(45)).toBe('F');
  });

  it('recalculates student overall progress and marks eligible for completion when evaluation is published', () => {
    // Student with 90% attendance and 100% assignments, but evaluation was not yet published
    const preApprovalProgress = calculateOverallProgress({
      attendancePercentage: 90,
      totalAssignments: 5,
      completedAssignments: 5,
      evaluationScorePercentage: null,
    });

    // 90*0.3 + 100*0.4 + 0 = 67%
    expect(preApprovalProgress.overallProgress).toBe(67);
    expect(preApprovalProgress.isEligibleForCompletion).toBe(false);
    expect(preApprovalProgress.completionReasons).toContain('Final evaluation not yet completed');

    // Admin bulk-approves evaluation with 90% score (Grade A+)
    const postApprovalProgress = calculateOverallProgress({
      attendancePercentage: 90,
      totalAssignments: 5,
      completedAssignments: 5,
      evaluationScorePercentage: 90,
    });

    // 90*0.3 (27) + 100*0.4 (40) + 90*0.3 (27) = 94%
    expect(postApprovalProgress.overallProgress).toBe(94);
    expect(postApprovalProgress.isEligibleForCompletion).toBe(true);
    expect(postApprovalProgress.completionReasons.length).toBe(0);
  });
});
