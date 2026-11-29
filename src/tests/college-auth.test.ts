import { describe, it, expect } from 'vitest';
import { loginSchema, collegeSchema, teacherCreateSchema, resetCredentialsSchema } from '@/validations';

describe('Validation Schemas for College & Teacher Authentication', () => {
  it('should validate College Login schema requiring collegeId', () => {
    const validCollegeLogin = {
      loginType: 'COLLEGE',
      collegeId: 'col-cet-01',
      username: 'college_admin',
      password: 'College@123',
    };
    const result = loginSchema.safeParse(validCollegeLogin);
    expect(result.success).toBe(true);
  });

  it('should reject College Login if collegeId is missing', () => {
    const invalidCollegeLogin = {
      loginType: 'COLLEGE',
      username: 'college_admin',
      password: 'College@123',
    };
    const result = loginSchema.safeParse(invalidCollegeLogin);
    expect(result.success).toBe(false);
  });

  it('should validate College Teacher Login schema requiring collegeId', () => {
    const validTeacherLogin = {
      loginType: 'COLLEGE_TEACHER',
      collegeId: 'col-cet-01',
      username: 'prof_sharma',
      password: 'Teacher@123',
    };
    const result = loginSchema.safeParse(validTeacherLogin);
    expect(result.success).toBe(true);
  });

  it('should validate Standard Admin/Student Login with identifier', () => {
    const validStandardLogin = {
      loginType: 'STANDARD',
      identifier: 'superadmin@visionx.com',
      password: 'Password@123',
    };
    const result = loginSchema.safeParse(validStandardLogin);
    expect(result.success).toBe(true);
  });

  it('should validate College creation with optional credentials and contact', () => {
    const collegeData = {
      name: 'Model Engineering College',
      code: 'MEC',
      email: 'principal@mec.ac.in',
      phone: '+91 94471 00000',
      address: 'Thrikkakara, Kochi',
      location: 'Kochi, Kerala',
      username: 'mec_admin',
      password: 'College@123',
      status: 'ACTIVE',
    };
    const result = collegeSchema.safeParse(collegeData);
    expect(result.success).toBe(true);
  });

  it('should validate Teacher creation requiring collegeId', () => {
    const teacherData = {
      name: 'Dr. John Mathew',
      email: 'john.mathew@mec.ac.in',
      collegeId: 'col-mec-01',
      username: 'john_01',
      password: 'Teacher@123',
      phone: '+91 98765 43210',
      department: 'Computer Science',
    };
    const result = teacherCreateSchema.safeParse(teacherData);
    expect(result.success).toBe(true);
  });

  it('should reject Teacher creation if collegeId is missing', () => {
    const teacherData = {
      name: 'Dr. John Mathew',
      email: 'john.mathew@mec.ac.in',
      password: 'Teacher@123',
    };
    const result = teacherCreateSchema.safeParse(teacherData);
    expect(result.success).toBe(false);
  });

  it('should validate College Teacher Login schema with department and collegeSubjectId', () => {
    const validTeacherLogin = {
      loginType: 'COLLEGE_TEACHER',
      collegeId: 'col-cet-01',
      department: 'Computer Science & Engineering',
      collegeSubjectId: '3f5118ee-30eb-44b5-92e9-91c66e780c8e',
      username: 'college_teacher',
      password: 'Teacher@123',
    };
    const result = loginSchema.safeParse(validTeacherLogin);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.department).toBe('Computer Science & Engineering');
      expect(result.data.collegeSubjectId).toBe('3f5118ee-30eb-44b5-92e9-91c66e780c8e');
    }
  });

  it('should validate Credential Reset schema', () => {
    const resetData = {
      userId: 'usr-12345',
      newPassword: 'TempPassword@456',
      forceChange: true,
    };
    const result = resetCredentialsSchema.safeParse(resetData);
    expect(result.success).toBe(true);
  });
});
