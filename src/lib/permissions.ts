import { AuthUser, Role } from '@/types';
import prisma from './prisma';

export function hasRole(user: AuthUser | null, allowedRoles: Role[]): boolean {
  if (!user) return false;
  return allowedRoles.includes(user.role);
}

export function isAdmin(user: AuthUser | null): boolean {
  return hasRole(user, ['SUPER_ADMIN', 'ADMIN']);
}

export function isCollege(user: AuthUser | null): boolean {
  return user?.role === 'COLLEGE';
}

export function isCollegeTeacher(user: AuthUser | null): boolean {
  return user?.role === 'COLLEGE_TEACHER';
}

export function isViewOnly(user: AuthUser | null): boolean {
  return user?.role === 'COLLEGE' || user?.role === 'COLLEGE_TEACHER';
}

export function canMutate(user: AuthUser | null): boolean {
  if (!user || isViewOnly(user)) return false;
  return isAdmin(user) || user.role === 'TEACHER' || user.role === 'STUDENT';
}

export function getEnforcedCollegeId(user: AuthUser | null): string | null {
  if (!user) return null;
  if (isViewOnly(user)) {
    return user.collegeId || 'UNAUTHORIZED_COLLEGE';
  }
  return null;
}

export async function canAccessStudent(user: AuthUser, studentId: string): Promise<boolean> {
  // Super Admin and Admin can access all students
  if (isAdmin(user)) return true;

  // College Teacher: strictly scoped to their college AND corresponding department
  if (user.role === 'COLLEGE_TEACHER') {
    if (!user.collegeId) return false;
    const student = await prisma.studentProfile.findUnique({
      where: { id: studentId },
      select: {
        collegeId: true,
        collegeSubjectId: true,
        collegeSubject: { select: { name: true } },
      },
    });
    if (!student || student.collegeId !== user.collegeId) return false;

    // Verify department alignment
    if (user.collegeSubjectId && student.collegeSubjectId) {
      if (student.collegeSubjectId === user.collegeSubjectId) return true;
    }
    if (user.department && student.collegeSubject?.name) {
      if (student.collegeSubject.name.trim().toLowerCase() === user.department.trim().toLowerCase()) {
        return true;
      }
    }
    return false;
  }

  // University / College Institutional Admin: scoped to their assigned college
  if (user.role === 'COLLEGE') {
    if (!user.collegeId) return false;
    const student = await prisma.studentProfile.findUnique({
      where: { id: studentId },
      select: { collegeId: true },
    });
    return student?.collegeId === user.collegeId;
  }

  // Student can only access their own profile
  if (user.role === 'STUDENT') {
    return user.studentProfileId === studentId;
  }

  // Teacher can only access students assigned directly to them OR in their subjects
  if (user.role === 'TEACHER' && user.teacherProfileId) {
    // Check direct assignment
    const directAssignment = await prisma.teacherStudent.findFirst({
      where: {
        teacherId: user.teacherProfileId,
        studentId: studentId,
      },
    });
    if (directAssignment) return true;

    // Check internship subject assignment
    const student = await prisma.studentProfile.findUnique({
      where: { id: studentId },
      select: { internshipSubjectId: true },
    });

    if (student) {
      const subjectAssignment = await prisma.teacherInternshipSubject.findFirst({
        where: {
          teacherId: user.teacherProfileId,
          internshipSubjectId: student.internshipSubjectId,
        },
      });
      if (subjectAssignment) return true;
    }
  }

  return false;
}

export async function canReviewSubmission(user: AuthUser, submissionId: string): Promise<boolean> {
  if (isViewOnly(user)) return false;
  if (isAdmin(user)) return true;
  if (user.role !== 'TEACHER' || !user.teacherProfileId) return false;

  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    select: {
      studentId: true,
      assignment: {
        select: {
          teacherId: true,
          internshipSubjectId: true,
        },
      },
    },
  });

  if (!submission) return false;

  // If teacher created the assignment
  if (submission.assignment.teacherId === user.teacherProfileId) return true;

  // Or if student is assigned to this teacher
  return canAccessStudent(user, submission.studentId);
}

export async function canEditAttendance(user: AuthUser, studentId: string): Promise<boolean> {
  if (isViewOnly(user)) return false;
  return canAccessStudent(user, studentId);
}

export async function canEvaluateStudent(user: AuthUser, studentId: string): Promise<boolean> {
  if (isViewOnly(user)) return false;
  return canAccessStudent(user, studentId);
}
