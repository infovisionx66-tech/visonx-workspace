import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { isAdmin } from '@/lib/permissions';
import { resetCredentialsSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized. Admin access required.' }, { status: 403 });
    }

    // 1. Fetch all Colleges and their user credentials
    const colleges = await prisma.college.findMany({
      where: { deletedAt: null },
      orderBy: { name: 'asc' },
      include: {
        users: {
          where: { role: 'COLLEGE', deletedAt: null },
          select: {
            id: true,
            username: true,
            email: true,
            status: true,
            mustChangePassword: true,
            lastLoginAt: true,
            updatedAt: true,
          },
        },
        _count: {
          select: {
            teachers: { where: { deletedAt: null } },
            students: { where: { deletedAt: null } },
          },
        },
      },
    });

    const collegeAccounts = colleges.map((col) => {
      const u = col.users[0];
      return {
        collegeId: col.id,
        collegeName: col.name,
        collegeCode: col.code,
        collegeStatus: col.status,
        userId: u?.id || null,
        username: u?.username || col.code?.toLowerCase() || 'No user',
        email: u?.email || col.email || '-',
        accountStatus: u ? u.status : col.status,
        passwordStatus: u ? (u.mustChangePassword ? 'Pending Change' : 'Active') : 'Not Set',
        mustChangePassword: u ? u.mustChangePassword : false,
        lastLoginAt: u?.lastLoginAt || null,
        updatedAt: u?.updatedAt || col.updatedAt,
        teacherCount: col._count.teachers,
        studentCount: col._count.students,
      };
    });

    // 2. Fetch all Teachers and their user credentials
    const teachers = await prisma.teacherProfile.findMany({
      where: { deletedAt: null },
      orderBy: { name: 'asc' },
      include: {
        college: { select: { id: true, name: true, code: true } },
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            status: true,
            role: true,
            mustChangePassword: true,
            lastLoginAt: true,
            updatedAt: true,
          },
        },
      },
    });

    const teacherAccounts = teachers.map((teach) => {
      const u = teach.user;
      return {
        teacherProfileId: teach.id,
        teacherName: teach.name,
        department: teach.department,
        collegeId: teach.collegeId,
        collegeName: teach.college?.name || 'Unassigned',
        collegeCode: teach.college?.code || '-',
        userId: u?.id || null,
        username: u?.username || u?.email?.split('@')[0] || 'No user',
        email: u?.email || '-',
        role: u?.role || 'COLLEGE_TEACHER',
        accountStatus: u ? u.status : teach.status,
        passwordStatus: u ? (u.mustChangePassword ? 'Pending Change' : 'Active') : 'Not Set',
        mustChangePassword: u ? u.mustChangePassword : false,
        lastLoginAt: u?.lastLoginAt || null,
        updatedAt: u?.updatedAt || teach.updatedAt,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        colleges: collegeAccounts,
        teachers: teacherAccounts,
      },
    });
  } catch (err) {
    console.error('Fetch credentials error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch credentials' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized. Admin access required.' }, { status: 403 });
    }

    const body = await req.json();
    const parseResult = resetCredentialsSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { userId, newPassword, forceChange } = parseResult.data;

    const targetUser = await prisma.user.findUnique({
      where: { id: userId, deletedAt: null },
      include: {
        college: { select: { id: true, name: true } },
        teacherProfile: { select: { id: true, name: true } },
      },
    });

    if (!targetUser) {
      return NextResponse.json({ success: false, message: 'Target user account not found' }, { status: 404 });
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        mustChangePassword: forceChange ?? true,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    await createAuditLog({
      user,
      action: 'ADMIN_RESET_CREDENTIALS',
      entity: 'User',
      entityId: userId,
      newValue: {
        targetUsername: targetUser.username,
        targetEmail: targetUser.email,
        targetRole: targetUser.role,
        forceChange,
      },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({
      success: true,
      message: `Password has been reset successfully for ${targetUser.username || targetUser.email}.`,
      data: {
        userId,
        username: targetUser.username,
        email: targetUser.email,
        temporaryPassword: newPassword,
      },
    });
  } catch (err: any) {
    console.error('Reset credentials error:', err);
    return NextResponse.json({ success: false, message: err.message || 'Failed to reset credentials' }, { status: 500 });
  }
}
