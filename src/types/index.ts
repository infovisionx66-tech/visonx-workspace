export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'TEACHER' | 'STUDENT' | 'COLLEGE' | 'COLLEGE_TEACHER';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
export type DurationType = 'HOURS' | 'DAYS';
export type StudentStatus = 'ACTIVE' | 'INACTIVE' | 'COMPLETED' | 'SUSPENDED';
export type GeneralStatus = 'ACTIVE' | 'INACTIVE';
export type AssignmentType = 'QUESTION' | 'TASK' | 'PROJECT' | 'QUIZ' | 'PRACTICAL';
export type AssignmentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type StudentAssignmentStatus =
  | 'PENDING'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'REVISION_REQUIRED'
  | 'APPROVED'
  | 'COMPLETED'
  | 'OVERDUE';
export type SubmissionStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'REVISION_REQUIRED'
  | 'APPROVED'
  | 'REJECTED';
export type ReviewAction = 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LEAVE' | 'HOLIDAY' | 'HALF_DAY';
export type EvaluationStatus = 'DRAFT' | 'SUBMITTED' | 'PUBLISHED' | 'REOPENED';
export type ReportType = 'ATTENDANCE' | 'EVALUATION' | 'COMPLETION' | 'BATCH';

export interface AuthUser {
  id: string;
  email: string;
  username?: string;
  role: Role;
  name: string;
  collegeId?: string;
  collegeName?: string;
  universityId?: string;
  studentProfileId?: string;
  teacherProfileId?: string;
  department?: string;
  collegeSubjectId?: string;
  status: UserStatus;
  mustChangePassword?: boolean;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  code?: string;
  errors?: Record<string, string[]>;
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}
