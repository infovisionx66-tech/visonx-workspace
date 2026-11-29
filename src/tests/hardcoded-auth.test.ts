import { describe, it, expect } from 'vitest';
import { findHardcodedUser, HARDCODED_ACCOUNTS, HARDCODED_COLLEGES } from '../lib/hardcoded-auth';

describe('Hardcoded Authentication System', () => {
  it('should authenticate Admin with primary credentials', () => {
    const res = findHardcodedUser('ADMIN', 'superadmin@visionx.com', 'Password@123');
    expect(res).not.toBeNull();
    expect(res?.user.role).toBe('SUPER_ADMIN');
    expect(res?.redirectUrl).toBe('/dashboard');
  });

  it('should authenticate Admin with short alias credentials', () => {
    const res = findHardcodedUser('ADMIN', 'admin', 'admin');
    expect(res).not.toBeNull();
    expect(res?.user.role).toBe('SUPER_ADMIN');
  });

  it('should authenticate Mentor with primary and short credentials', () => {
    const res1 = findHardcodedUser('MENTOR', 'teacher@visionx.com', 'Password@123');
    expect(res1).not.toBeNull();
    expect(res1?.user.role).toBe('TEACHER');

    const res2 = findHardcodedUser('MENTOR', 'mentor', 'mentor');
    expect(res2).not.toBeNull();
    expect(res2?.user.role).toBe('TEACHER');
  });

  it('should authenticate Project Manager login with pm credentials', () => {
    const res = findHardcodedUser('PROJECT_MANAGER', 'pm', 'pm');
    expect(res).not.toBeNull();
    expect(res?.user.role).toBe('TEACHER');
    expect(res?.redirectUrl).toBe('/dashboard');
  });

  it('should authenticate Employee login with employee credentials', () => {
    const res = findHardcodedUser('EMPLOYEE', 'employee', 'employee');
    expect(res).not.toBeNull();
    expect(res?.user.role).toBe('TEACHER');
    expect(res?.redirectUrl).toBe('/dashboard');
  });

  it('should authenticate Intern with KTU ID, short credentials and email', () => {
    const res = findHardcodedUser('INTERN', 'intern', 'intern');
    expect(res).not.toBeNull();
    expect(res?.user.role).toBe('STUDENT');
    expect(res?.redirectUrl).toBe('/dashboard');
  });

  it('should authenticate Student with KTU ID and email', () => {
    const res1 = findHardcodedUser('STUDENT', 'KTU123456', 'Password@123');
    expect(res1).not.toBeNull();
    expect(res1?.user.role).toBe('STUDENT');
    expect(res1?.user.universityId).toBe('KTU123456');

    const res2 = findHardcodedUser('STUDENT', 'student', 'student');
    expect(res2).not.toBeNull();
    expect(res2?.user.role).toBe('STUDENT');
  });

  it('should authenticate College view-only account with selected college', () => {
    const collegeId = HARDCODED_COLLEGES[0].id;
    const res = findHardcodedUser('COLLEGE', 'college_admin', 'College@123', collegeId);
    expect(res).not.toBeNull();
    expect(res?.user.role).toBe('COLLEGE');
    expect(res?.user.collegeId).toBe(collegeId);
    expect(res?.redirectUrl).toBe('/college/dashboard');

    const resShort = findHardcodedUser('COLLEGE', 'college', 'college', collegeId);
    expect(resShort).not.toBeNull();
    expect(resShort?.user.role).toBe('COLLEGE');
  });

  it('should authenticate College Teacher view-only account with selected college and department', () => {
    const collegeId = HARDCODED_COLLEGES[0].id;
    const deptName = 'Mechanical Engineering';
    const deptId = 'dept-mech-01';
    const res = findHardcodedUser('COLLEGE_TEACHER', 'college_teacher', 'Teacher@123', collegeId, deptName, deptId);
    expect(res).not.toBeNull();
    expect(res?.user.role).toBe('COLLEGE_TEACHER');
    expect(res?.user.collegeId).toBe(collegeId);
    expect(res?.user.department).toBe(deptName);
    expect(res?.user.collegeSubjectId).toBe(deptId);
    expect(res?.redirectUrl).toBe('/college-teacher/dashboard');

    const resShort = findHardcodedUser('COLLEGE_TEACHER', 'teacher', 'teacher', collegeId);
    expect(resShort).not.toBeNull();
    expect(resShort?.user.role).toBe('COLLEGE_TEACHER');
    expect(resShort?.user.department).toBe('Computer Science & Engineering');
  });

  it('should reject invalid passwords', () => {
    const res = findHardcodedUser('ADMIN', 'superadmin@visionx.com', 'WrongPassword');
    expect(res).toBeNull();
  });

  it('should reject wrong login type role cross-overs', () => {
    // Admin credentials entered on Student Login
    const res = findHardcodedUser('STUDENT', 'superadmin@visionx.com', 'Password@123');
    expect(res).toBeNull();
  });
});
