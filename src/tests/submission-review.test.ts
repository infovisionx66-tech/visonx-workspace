import { describe, it, expect } from 'vitest';
import { submissionReviewSchema } from '@/validations';
import { calculateOverallProgress } from '@/lib/calculator';

describe('Submission Review Validation & Processing Flow', () => {
  it('successfully validates REVISION_REQUESTED without marks or feedback', () => {
    const payload = {
      submissionId: 'sub-123',
      action: 'REVISION_REQUESTED',
    };

    const result = submissionReviewSchema.safeParse(payload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.action).toBe('REVISION_REQUESTED');
      expect(result.data.marks).toBeUndefined();
      expect(result.data.feedback).toBeUndefined();
    }
  });

  it('successfully validates REJECTED without marks or feedback', () => {
    const payload = {
      submissionId: 'sub-123',
      action: 'REJECTED',
    };

    const result = submissionReviewSchema.safeParse(payload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.action).toBe('REJECTED');
      expect(result.data.marks).toBeUndefined();
      expect(result.data.feedback).toBeUndefined();
    }
  });

  it('handles empty string marks ("") and whitespace feedback for REVISION_REQUESTED and REJECTED', () => {
    const revisionPayload = {
      submissionId: 'sub-123',
      action: 'REVISION_REQUESTED',
      marks: '',
      feedback: '   ',
    };

    const revisionResult = submissionReviewSchema.safeParse(revisionPayload);
    expect(revisionResult.success).toBe(true);
    if (revisionResult.success) {
      expect(revisionResult.data.marks).toBeNull();
      expect(revisionResult.data.feedback).toBe('');
    }

    const rejectPayload = {
      submissionId: 'sub-123',
      action: 'REJECTED',
      marks: null,
      feedback: null,
    };

    const rejectResult = submissionReviewSchema.safeParse(rejectPayload);
    expect(rejectResult.success).toBe(true);
    if (rejectResult.success) {
      expect(rejectResult.data.marks).toBeNull();
      expect(rejectResult.data.feedback).toBeNull();
    }
  });

  it('validates APPROVED action with numeric marks and feedback', () => {
    const payload = {
      submissionId: 'sub-123',
      action: 'APPROVED',
      marks: 95,
      feedback: 'Excellent work!',
    };

    const result = submissionReviewSchema.safeParse(payload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.action).toBe('APPROVED');
      expect(result.data.marks).toBe(95);
      expect(result.data.feedback).toBe('Excellent work!');
    }
  });

  it('rejects negative marks', () => {
    const payload = {
      submissionId: 'sub-123',
      action: 'APPROVED',
      marks: -10,
    };

    const result = submissionReviewSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects unsupported action enum values', () => {
    const payload = {
      submissionId: 'sub-123',
      action: 'UNKNOWN_ACTION',
    };

    const result = submissionReviewSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('adjusts completion eligibility when an assignment transitions to revision or rejected', () => {
    // When 2 out of 2 assignments are approved
    const fullProgress = calculateOverallProgress({
      attendancePercentage: 100,
      totalAssignments: 2,
      completedAssignments: 2,
      evaluationScorePercentage: 90,
    });
    expect(fullProgress.isEligibleForCompletion).toBe(true);
    expect(fullProgress.assignmentCompletionPercentage).toBe(100);

    // If one assignment is rejected or sent for revision (only 1 out of 2 approved)
    const revisedProgress = calculateOverallProgress({
      attendancePercentage: 100,
      totalAssignments: 2,
      completedAssignments: 1, // Only 1 approved now
      evaluationScorePercentage: 90,
    });
    expect(revisedProgress.assignmentCompletionPercentage).toBe(50);
    expect(revisedProgress.isEligibleForCompletion).toBe(false);
    expect(revisedProgress.completionReasons).toContain(
      'Assignments below minimum 80% (current: 50%)'
    );
  });
});
