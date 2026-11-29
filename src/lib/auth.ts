import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import { AuthUser, Role } from '@/types';
import prisma from './prisma';

const JWT_SECRET = process.env.AUTH_SECRET || 'visionx_jwt_super_secret_fallback_key_2026';
export const TOKEN_COOKIE_NAME = 'visionx_auth_token';

export async function hashPassword(plainText: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plainText, salt);
}

export async function verifyPassword(plainText: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plainText, hash);
}

export function signToken(payload: AuthUser): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): AuthUser | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthUser;
  } catch {
    return null;
  }
}

export async function getCurrentUser(req?: NextRequest): Promise<AuthUser | null> {
  let token: string | undefined;

  if (req) {
    // Check Authorization header first
    const authHeader = req.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    } else {
      // Check cookies
      token = req.cookies.get(TOKEN_COOKIE_NAME)?.value || req.cookies.get('edqoo_auth_token')?.value;
    }
  } else {
    try {
      const cookieStore = cookies();
      token = cookieStore.get(TOKEN_COOKIE_NAME)?.value || cookieStore.get('edqoo_auth_token')?.value;
    } catch {
      // Cookies not accessible in current context
    }
  }

  if (!token) return null;

  const decoded = verifyToken(token);
  if (!decoded || !decoded.id) return null;

  // Immediately accept hardcoded demo users if marked
  if (decoded.id.startsWith('hardcoded-')) {
    return decoded;
  }

  try {
    // 1. Verify user exists in database by id
    let user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        status: true,
        collegeId: true,
        mustChangePassword: true,
        lockedUntil: true,
        college: {
          select: { id: true, name: true, status: true },
        },
        studentProfile: {
          select: { id: true, name: true, universityId: true },
        },
        teacherProfile: {
          select: {
            id: true,
            name: true,
            collegeId: true,
            department: true,
            college: { select: { id: true, name: true, status: true } },
          },
        },
      },
    });

    // 2. If not found by id, attempt lookup by email (resolves seeded DB users if token has legacy/offline id)
    if (!user && decoded.email) {
      user = await prisma.user.findUnique({
        where: { email: decoded.email.toLowerCase() },
        select: {
          id: true,
          email: true,
          username: true,
          role: true,
          status: true,
          collegeId: true,
          mustChangePassword: true,
          lockedUntil: true,
          college: {
            select: { id: true, name: true, status: true },
          },
          studentProfile: {
            select: { id: true, name: true, universityId: true },
          },
          teacherProfile: {
            select: {
              id: true,
              name: true,
              collegeId: true,
              department: true,
              college: { select: { id: true, name: true, status: true } },
            },
          },
        },
      });
    }

    // 3. If student not found by email, attempt lookup by universityId
    if (!user && decoded.universityId) {
      user = await prisma.user.findFirst({
        where: { studentProfile: { universityId: decoded.universityId } },
        select: {
          id: true,
          email: true,
          username: true,
          role: true,
          status: true,
          collegeId: true,
          mustChangePassword: true,
          lockedUntil: true,
          college: {
            select: { id: true, name: true, status: true },
          },
          studentProfile: {
            select: { id: true, name: true, universityId: true },
          },
          teacherProfile: {
            select: {
              id: true,
              name: true,
              collegeId: true,
              department: true,
              college: { select: { id: true, name: true, status: true } },
            },
          },
        },
      });
    }

    // If still not in DB, fallback gracefully to decoded token payload
    if (!user) {
      return decoded;
    }

    if (user.status !== 'ACTIVE') return null;
    if (user.lockedUntil && user.lockedUntil > new Date()) return null;

    // If user is associated with a college, college must be active
    const collegeStatus = user.college?.status || user.teacherProfile?.college?.status;
    if (collegeStatus && collegeStatus !== 'ACTIVE') return null;

    let displayName = 'Administrator';
    if (user.role === 'COLLEGE') {
      displayName = user.college?.name || user.username || 'College Administrator';
    } else if (user.role === 'COLLEGE_TEACHER') {
      displayName = user.teacherProfile?.name || user.username || 'College Teacher';
    } else if (user.studentProfile?.name) {
      displayName = user.studentProfile.name;
    } else if (user.teacherProfile?.name) {
      displayName = user.teacherProfile.name;
    }

    return {
      id: user.id,
      email: user.email,
      username: user.username || undefined,
      role: user.role as Role,
      name: displayName,
      collegeId: user.collegeId || user.teacherProfile?.collegeId || undefined,
      collegeName: user.college?.name || user.teacherProfile?.college?.name || undefined,
      universityId: user.studentProfile?.universityId || decoded.universityId,
      studentProfileId: user.studentProfile?.id || decoded.studentProfileId,
      teacherProfileId: user.teacherProfile?.id || decoded.teacherProfileId,
      department: decoded.department || user.teacherProfile?.department || undefined,
      collegeSubjectId: decoded.collegeSubjectId || undefined,
      status: user.status,
      mustChangePassword: user.mustChangePassword,
    };
  } catch (err) {
    console.warn('DB lookup failed in getCurrentUser, falling back to token payload:', err);
    return decoded;
  }
}
