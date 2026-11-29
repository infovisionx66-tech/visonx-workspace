import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, signToken, verifyToken } from '@/lib/auth';
import { AuthUser } from '@/types';

describe('Authentication & Password Security Tests', () => {
  it('should securely hash password with bcrypt', async () => {
    const plain = 'StrongPass@123';
    const hash = await hashPassword(plain);

    expect(hash).not.toBe(plain);
    expect(hash.startsWith('$2a$') || hash.startsWith('$2b$')).toBe(true);

    const isMatch = await verifyPassword(plain, hash);
    expect(isMatch).toBe(true);

    const isMismatch = await verifyPassword('WrongPassword', hash);
    expect(isMismatch).toBe(false);
  });

  it('should issue and verify valid JWT session token', () => {
    const user: AuthUser = {
      id: 'usr-123',
      email: 'student@edqoo.com',
      role: 'STUDENT',
      name: 'Aarav Sharma',
      universityId: 'KTU123456',
      studentProfileId: 'st-123',
      status: 'ACTIVE',
    };

    const token = signToken(user);
    expect(token).toBeDefined();

    const decoded = verifyToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.email).toBe('student@edqoo.com');
    expect(decoded?.role).toBe('STUDENT');
    expect(decoded?.universityId).toBe('KTU123456');
  });

  it('should reject invalid or tampered JWT token', () => {
    const invalid = verifyToken('invalid.tampered.token');
    expect(invalid).toBeNull();
  });
});
