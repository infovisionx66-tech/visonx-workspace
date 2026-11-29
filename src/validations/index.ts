import { z } from 'zod';

export const registerSchema = z.object({
  studentName: z
    .string()
    .trim()
    .min(2, 'Student Name must be at least 2 characters')
    .max(100, 'Student Name must not exceed 100 characters'),
  universityId: z
    .string()
    .trim()
    .min(2, 'University ID must be at least 2 characters')
    .max(50, 'University ID must not exceed 50 characters')
    .regex(/^[A-Za-z0-9_-]+$/, 'University ID can only contain letters, numbers, hyphens and underscores'),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  collegeId: z.string().min(1, 'Please select a College'),
  collegeSubjectId: z.string().min(1, 'Please select a College Subject'),
  internshipSubjectId: z.string().min(1, 'Please select an Internship Subject'),
  startingDate: z.string().min(1, 'Starting Date is required'),
  durationType: z.enum(['HOURS', 'DAYS'], {
    errorMap: () => ({ message: 'Duration type must be HOURS or DAYS' }),
  }),
  durationValue: z.coerce.number().int().positive('Duration must be a positive integer'),
});

export const loginSchema = z
  .object({
    identifier: z.string().trim().optional(),
    username: z.string().trim().optional(),
    password: z.string().min(1, 'Password is required'),
    loginType: z
      .enum([
        'COLLEGE',
        'COLLEGE_TEACHER',
        'ADMIN',
        'MENTOR',
        'PROJECT_MANAGER',
        'STUDENT',
        'INTERN',
        'EMPLOYEE',
        'STANDARD',
      ])
      .default('ADMIN'),
    collegeId: z.string().optional().nullable(),
    department: z.string().optional().nullable(),
    collegeSubjectId: z.string().optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.loginType === 'COLLEGE' || data.loginType === 'COLLEGE_TEACHER') {
        return Boolean(data.collegeId && data.collegeId.trim().length > 0);
      }
      return true;
    },
    { message: 'Please select your college to continue.', path: ['collegeId'] }
  )
  .refine(
    (data) => Boolean((data.username && data.username.trim()) || (data.identifier && data.identifier.trim())),
    { message: 'Username or identifier is required', path: ['username'] }
  );

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export const adminResetPasswordSchema = z.object({
  userId: z.string().optional(),
  studentId: z.string().optional(),
  newPassword: z.string().min(6, 'Temporary password must be at least 6 characters'),
  forceReset: z.boolean().default(true),
});

export const collegeSchema = z.object({
  name: z.string().trim().min(3, 'College name must be at least 3 characters'),
  code: z.string().trim().max(10).optional().nullable(),
  email: z.string().trim().email('Invalid email').optional().nullable().or(z.literal('')),
  phone: z.string().trim().max(20).optional().nullable().or(z.literal('')),
  address: z.string().trim().max(250).optional().nullable().or(z.literal('')),
  location: z.string().trim().optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
  username: z.string().trim().min(3, 'Username must be at least 3 characters').optional().nullable().or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters').optional().nullable().or(z.literal('')),
});

export const collegeSubjectSchema = z.object({
  name: z.string().trim().min(2, 'Subject name is required'),
  code: z.string().trim().max(10).optional().nullable(),
  collegeId: z.string().optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
});

export const internshipSubjectSchema = z.object({
  name: z.string().trim().min(2, 'Subject name is required'),
  description: z.string().trim().optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
  durationOptionIds: z.array(z.string()).optional(),
});

export const durationOptionSchema = z.object({
  type: z.enum(['HOURS', 'DAYS']),
  value: z.coerce.number().int().positive('Value must be a positive number'),
  label: z.string().trim().min(1, 'Label is required'),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
});

export const assignmentSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().min(1, 'Description is required'),
  question: z.string().trim().min(1, 'Question / Task details required'),
  instructions: z.string().trim().optional().nullable(),
  type: z.enum(['QUESTION', 'TASK', 'PROJECT', 'QUIZ', 'PRACTICAL']).default('QUESTION'),
  internshipSubjectId: z.string().min(1, 'Internship Subject is required'),
  teacherId: z.string().optional().nullable(),
  maxMarks: z.coerce.number().min(1, 'Max marks must be at least 1').default(100),
  startDate: z.string().min(1, 'Start date is required'),
  deadline: z.string().min(1, 'Deadline is required'),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('PUBLISHED'),
  assignTo: z.enum(['ALL_SUBJECT', 'INDIVIDUAL', 'MULTIPLE', 'ALL_STUDENTS']).default('ALL_SUBJECT'),
  studentIds: z.array(z.string()).optional(),
  attachmentUrl: z.string().optional().nullable(),
  attachmentName: z.string().optional().nullable(),
});

export const submissionReviewSchema = z.object({
  submissionId: z.string().min(1, 'Submission ID is required'),
  marks: z
    .preprocess((val) => {
      if (val === '' || val === null || val === undefined) return null;
      const num = Number(val);
      return isNaN(num) ? undefined : num;
    }, z.number().min(0, 'Marks cannot be negative').nullable().optional())
    .optional()
    .nullable(),
  feedback: z.string().trim().optional().nullable().or(z.literal('')),
  action: z.enum(['APPROVED', 'REJECTED', 'REVISION_REQUESTED']),
});

export const attendanceRecordSchema = z.object({
  studentId: z.string().optional(),
  date: z.string().min(1, 'Date is required'),
  status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'HOLIDAY', 'HALF_DAY']).default('PRESENT'),
  checkInTime: z.string().optional().nullable(),
  checkOutTime: z.string().optional().nullable(),
  hoursWorked: z.coerce.number().min(0).max(24).optional().nullable(),
  remarks: z.string().trim().max(500).optional().nullable(),
  isValidated: z.boolean().optional(),
});

export const bulkAttendanceSchema = z.object({
  date: z.string().optional(),
  records: z.array(attendanceRecordSchema),
});

export const attendanceValidationSchema = z.object({
  attendanceIds: z.array(z.string().min(1)).min(1, 'Please select at least one record'),
  action: z.enum(['VALIDATE', 'SANCTION', 'REJECT', 'MARK_ABSENT']).default('VALIDATE'),
  status: z.enum(['PRESENT', 'ABSENT', 'LEAVE', 'HOLIDAY', 'HALF_DAY']).optional(),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const evaluationSchema = z.object({
  studentId: z.string().min(1, 'Student ID is required'),
  templateId: z.string().min(1, 'Template ID is required'),
  status: z.enum(['DRAFT', 'SUBMITTED', 'PUBLISHED', 'REOPENED']).default('SUBMITTED'),
  teacherComments: z.string().trim().optional().nullable(),
  finalRemarks: z.string().trim().optional().nullable(),
  scores: z.array(
    z.object({
      categoryName: z.string().min(1),
      score: z.coerce.number().min(0),
      maxScore: z.coerce.number().positive(),
      comments: z.string().trim().optional().nullable(),
    })
  ),
});

export const bulkEvaluationApprovalSchema = z.object({
  evaluationIds: z.array(z.string().min(1)).min(1, 'Please select at least one evaluation report'),
  action: z.enum(['APPROVE', 'REJECT', 'REOPEN']).default('APPROVE'),
  finalRemarks: z.string().trim().optional().nullable(),
});

export const evaluationTemplateSchema = z.object({
  name: z.string().trim().min(3, 'Template name is required'),
  description: z.string().trim().optional().nullable(),
  internshipSubjectId: z.string().optional().nullable(),
  passingMarks: z.coerce.number().positive().default(50),
  categories: z.array(
    z.object({
      name: z.string().trim().min(1, 'Category name is required'),
      maxScore: z.coerce.number().positive('Max score must be positive'),
      orderIndex: z.number().int().default(0),
    })
  ),
});

export const teacherCreateSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  email: z.string().trim().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().trim().optional().nullable().or(z.literal('')),
  department: z.string().trim().optional().nullable().or(z.literal('')),
  collegeId: z.string().min(1, 'Please select a College'),
  username: z.string().trim().min(3, 'Username must be at least 3 characters').optional().nullable().or(z.literal('')),
  subjectIds: z.array(z.string()).optional(),
  studentIds: z.array(z.string()).optional(),
});

export const resetCredentialsSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
  newPassword: z.string().min(6, 'Temporary password must be at least 6 characters'),
  forceChange: z.boolean().default(true),
});
