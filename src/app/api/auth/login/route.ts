import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { verifyPassword, signToken, TOKEN_COOKIE_NAME } from '@/lib/auth';
import { loginSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';
import { AuthUser, Role } from '@/types';
import { findHardcodedUser } from '@/lib/hardcoded-auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parseResult = loginSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: parseResult.error.errors[0]?.message || 'Please provide valid login credentials',
          errors: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { identifier, username, password, loginType, collegeId, department, collegeSubjectId } = parseResult.data;
    const ipAddress = req.headers.get('x-forwarded-for') || '127.0.0.1';
    const loginUser = (username || identifier || '').trim();

    if (!loginUser) {
      return NextResponse.json(
        { success: false, message: 'Please enter your username, email, or ID.' },
        { status: 400 }
      );
    }

    const checkHardcodedFallback = async () => {
      const hardcodedMatch = findHardcodedUser(
        loginType,
        loginUser,
        password,
        collegeId || undefined,
        department || undefined,
        collegeSubjectId || undefined
      );
      if (hardcodedMatch) {
        const { user: authUser, redirectUrl } = hardcodedMatch;
        const token = signToken(authUser);

        try {
          await createAuditLog({
            user: authUser,
            action: 'USER_LOGIN',
            entity: 'User',
            entityId: authUser.id,
            newValue: { loginType, collegeId: authUser.collegeId, hardcoded: true },
            ipAddress,
          });
        } catch {
          // Safe to ignore if DB connection is offline
        }

        const response = NextResponse.json({
          success: true,
          message: 'Logged in successfully',
          data: {
            user: authUser,
            token,
            redirectUrl,
          },
        });

        response.cookies.set({
          name: TOKEN_COOKIE_NAME,
          value: token,
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: 7 * 24 * 60 * 60,
        });

        return response;
      }
      return null;
    };

    let user: any = null;
    try {
      if (loginType === 'COLLEGE') {
        if (!collegeId) {
          return NextResponse.json(
            { success: false, message: 'Please select your college to continue.' },
            { status: 400 }
          );
        }

        // Check college exists and is active
        const college = await prisma.college.findFirst({
          where: { id: collegeId, status: 'ACTIVE', deletedAt: null },
        });

        if (!college) {
          const fallback = await checkHardcodedFallback();
          if (fallback) return fallback;
          return NextResponse.json(
            { success: false, message: 'Invalid college or login credentials.' },
            { status: 401 }
          );
        }

        user = await prisma.user.findFirst({
          where: {
            role: 'COLLEGE',
            collegeId: college.id,
            deletedAt: null,
            OR: [
              { username: { equals: loginUser, mode: 'insensitive' } },
              { email: { equals: loginUser.toLowerCase(), mode: 'insensitive' } },
            ],
          },
          include: {
            college: { select: { id: true, name: true, status: true } },
          },
        });
      } else if (loginType === 'COLLEGE_TEACHER') {
        if (!collegeId) {
          return NextResponse.json(
            { success: false, message: 'Please select your college to continue.' },
            { status: 400 }
          );
        }

        const college = await prisma.college.findFirst({
          where: { id: collegeId, status: 'ACTIVE', deletedAt: null },
        });

        if (!college) {
          const fallback = await checkHardcodedFallback();
          if (fallback) return fallback;
          return NextResponse.json(
            { success: false, message: 'Invalid college or login credentials.' },
            { status: 401 }
          );
        }

        user = await prisma.user.findFirst({
          where: {
            role: { in: ['COLLEGE_TEACHER', 'TEACHER'] },
            deletedAt: null,
            OR: [
              { collegeId: college.id },
              { teacherProfile: { collegeId: college.id } },
            ],
            AND: [
              {
                OR: [
                  { username: { equals: loginUser, mode: 'insensitive' } },
                  { email: { equals: loginUser.toLowerCase(), mode: 'insensitive' } },
                ],
              },
            ],
          },
          include: {
            college: { select: { id: true, name: true, status: true } },
            teacherProfile: {
              select: { id: true, name: true, collegeId: true, department: true, college: { select: { id: true, name: true, status: true } } },
            },
          },
        });
      } else if (loginType === 'ADMIN') {
        user = await prisma.user.findFirst({
          where: {
            role: { in: ['SUPER_ADMIN', 'ADMIN'] },
            deletedAt: null,
            OR: [
              { email: { equals: loginUser.toLowerCase(), mode: 'insensitive' } },
              { username: { equals: loginUser, mode: 'insensitive' } },
            ],
          },
          include: {
            college: { select: { id: true, name: true, status: true } },
            studentProfile: { select: { id: true, name: true, universityId: true } },
            teacherProfile: { select: { id: true, name: true, collegeId: true } },
          },
        });
      } else if (loginType === 'MENTOR' || loginType === 'PROJECT_MANAGER') {
        user = await prisma.user.findFirst({
          where: {
            role: 'TEACHER',
            deletedAt: null,
            OR: [
              { email: { equals: loginUser.toLowerCase(), mode: 'insensitive' } },
              { username: { equals: loginUser, mode: 'insensitive' } },
            ],
          },
          include: {
            college: { select: { id: true, name: true, status: true } },
            teacherProfile: {
              select: { id: true, name: true, collegeId: true, department: true, college: { select: { id: true, name: true, status: true } } },
            },
          },
        });
      } else if (loginType === 'EMPLOYEE') {
        user = await prisma.user.findFirst({
          where: {
            role: { in: ['TEACHER', 'ADMIN', 'SUPER_ADMIN'] },
            deletedAt: null,
            OR: [
              { email: { equals: loginUser.toLowerCase(), mode: 'insensitive' } },
              { username: { equals: loginUser, mode: 'insensitive' } },
            ],
          },
          include: {
            college: { select: { id: true, name: true, status: true } },
            teacherProfile: {
              select: { id: true, name: true, collegeId: true, department: true, college: { select: { id: true, name: true, status: true } } },
            },
          },
        });
      } else if (loginType === 'STUDENT' || loginType === 'INTERN') {
        user = await prisma.user.findFirst({
          where: {
            role: 'STUDENT',
            deletedAt: null,
            OR: [
              { email: { equals: loginUser.toLowerCase(), mode: 'insensitive' } },
              { studentProfile: { universityId: loginUser } },
              { username: { equals: loginUser, mode: 'insensitive' } },
            ],
          },
          include: {
            college: { select: { id: true, name: true, status: true } },
            studentProfile: { select: { id: true, name: true, universityId: true } },
          },
        });
      } else {
        // Standard Fallback
        user = await prisma.user.findFirst({
          where: {
            deletedAt: null,
            OR: [
              { email: { equals: loginUser.toLowerCase(), mode: 'insensitive' } },
              { username: { equals: loginUser, mode: 'insensitive' } },
              { studentProfile: { universityId: loginUser } },
            ],
          },
          include: {
            college: { select: { id: true, name: true, status: true } },
            studentProfile: {
              select: { id: true, name: true, universityId: true },
            },
            teacherProfile: {
              select: { id: true, name: true, collegeId: true, college: { select: { id: true, name: true, status: true } } },
            },
          },
        });
      }
    } catch (dbErr) {
      console.warn('DB lookup failed during login:', dbErr);
    }

    if (!user) {
      const fallback = await checkHardcodedFallback();
      if (fallback) return fallback;
      return NextResponse.json(
        { success: false, message: 'Invalid credentials or login information.' },
        { status: 401 }
      );
    }

    // Check account lockout
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return NextResponse.json(
        {
          success: false,
          message: 'Account is temporarily locked due to too many failed attempts. Please try again later or contact your administrator.',
        },
        { status: 423 }
      );
    }

    // Check if user is active
    if (user.status !== 'ACTIVE') {
      return NextResponse.json(
        { success: false, message: 'Account is inactive. Please contact administration.' },
        { status: 403 }
      );
    }

    // If associated with a college, verify college is active
    const collegeStatus = user.college?.status || user.teacherProfile?.college?.status;
    if (collegeStatus && collegeStatus !== 'ACTIVE') {
      return NextResponse.json(
        { success: false, message: 'Your college account is currently inactive. Please contact administration.' },
        { status: 403 }
      );
    }

    // Verify password
    let isPasswordValid = false;
    if (user.passwordHash) {
      isPasswordValid = await verifyPassword(password, user.passwordHash);
    }

    if (!isPasswordValid) {
      // Check if password matches fallback credentials before locking
      const fallback = await checkHardcodedFallback();
      if (fallback) return fallback;

      const attempts = user.failedLoginAttempts + 1;
      const lockedUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;

      try {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: attempts,
            lockedUntil,
          },
        });

        await createAuditLog({
          user: { id: user.id, email: user.email, role: user.role as Role, name: user.email, status: user.status },
          action: 'FAILED_LOGIN_ATTEMPT',
          entity: 'User',
          entityId: user.id,
          newValue: { attempts, loginType },
          ipAddress,
        });
      } catch {
        // ignore
      }

      return NextResponse.json(
        {
          success: false,
          message: attempts >= 5
            ? 'Account locked for 15 minutes due to 5 failed attempts'
            : `Invalid credentials. ${5 - attempts} attempts remaining before temporary lockout.`,
        },
        { status: 401 }
      );
    }

    // Reset failed login attempts on successful login
    try {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: new Date(),
        },
      });
    } catch {
      // ignore
    }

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

    let finalDept = department || user.teacherProfile?.department || undefined;
    let finalSubjectId = collegeSubjectId || undefined;
    if (loginType === 'COLLEGE_TEACHER' && collegeId) {
      if (!finalSubjectId && finalDept) {
        try {
          const sub = await prisma.collegeSubject.findFirst({
            where: {
              collegeId,
              name: { equals: finalDept, mode: 'insensitive' },
              deletedAt: null,
            },
          });
          if (sub) finalSubjectId = sub.id;
        } catch {
          // ignore
        }
      }
    }

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      username: user.username || undefined,
      role: user.role as Role,
      name: displayName,
      collegeId: user.collegeId || user.teacherProfile?.collegeId || undefined,
      collegeName: user.college?.name || user.teacherProfile?.college?.name || undefined,
      universityId: user.studentProfile?.universityId,
      studentProfileId: user.studentProfile?.id,
      teacherProfileId: user.teacherProfile?.id,
      department: finalDept,
      collegeSubjectId: finalSubjectId,
      status: user.status,
      mustChangePassword: user.mustChangePassword,
    };

    const token = signToken(authUser);

    await createAuditLog({
      user: authUser,
      action: 'USER_LOGIN',
      entity: 'User',
      entityId: user.id,
      newValue: { loginType, collegeId: authUser.collegeId },
      ipAddress,
    });

    // Determine target redirect url
    let redirectUrl = '/dashboard';
    if (user.role === 'COLLEGE') {
      redirectUrl = '/college/dashboard';
    } else if (user.role === 'COLLEGE_TEACHER') {
      redirectUrl = '/college-teacher/dashboard';
    }

    const response = NextResponse.json({
      success: true,
      message: 'Logged in successfully',
      data: {
        user: authUser,
        token,
        redirectUrl,
      },
    });

    // Set secure HttpOnly cookie
    response.cookies.set({
      name: TOKEN_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60, // 7 days
    });

    return response;
  } catch (err: any) {
    console.error('Login error:', err);
    return NextResponse.json(
      { success: false, message: 'An unexpected error occurred during login' },
      { status: 500 }
    );
  }
}
