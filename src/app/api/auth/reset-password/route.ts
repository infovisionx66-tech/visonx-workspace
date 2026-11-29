import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { isAdmin } from '@/lib/permissions';
import { adminResetPasswordSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized. Admin access required.' }, { status: 403 });
    }

    const body = await req.json();
    const parseResult = adminResetPasswordSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid input',
          errors: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { studentId, newPassword, forceReset } = parseResult.data;

    // Find student profile and its user
    const student = await prisma.studentProfile.findUnique({
      where: { id: studentId },
      include: { user: true },
    });

    if (!student || !student.user) {
      return NextResponse.json({ success: false, message: 'Student not found' }, { status: 404 });
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.user.update({
      where: { id: student.userId },
      data: {
        passwordHash,
        mustChangePassword: forceReset,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    // Create Audit Log
    await createAuditLog({
      user,
      action: 'ADMIN_RESET_PASSWORD',
      entity: 'StudentProfile',
      entityId: student.id,
      newValue: {
        studentName: student.name,
        universityId: student.universityId,
        mustChangePassword: forceReset,
      },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({
      success: true,
      message: `Password reset successfully for ${student.name} (${student.universityId}). The temporary password has been set.`,
    });
  } catch (err) {
    console.error('Reset password error:', err);
    return NextResponse.json(
      { success: false, message: 'Failed to reset password' },
      { status: 500 }
    );
  }
}
