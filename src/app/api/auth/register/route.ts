import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { registerSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parseResult = registerSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          message: 'Validation failed',
          errors: parseResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const {
      studentName,
      universityId,
      email,
      password,
      collegeId,
      collegeSubjectId,
      internshipSubjectId,
      startingDate,
      durationType,
      durationValue,
    } = parseResult.data;

    // Check duplicate email
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });
    if (existingUser) {
      return NextResponse.json(
        { success: false, message: 'An account with this email already exists' },
        { status: 409 }
      );
    }

    // Check duplicate university ID
    const existingUniversityId = await prisma.studentProfile.findUnique({
      where: { universityId },
    });
    if (existingUniversityId) {
      return NextResponse.json(
        { success: false, message: 'This University ID is already registered' },
        { status: 409 }
      );
    }

    // Verify college is active
    const college = await prisma.college.findFirst({
      where: { id: collegeId, status: 'ACTIVE', deletedAt: null },
    });
    if (!college) {
      return NextResponse.json(
        { success: false, message: 'Selected College is invalid or inactive' },
        { status: 400 }
      );
    }

    // Verify college subject
    const collegeSubject = await prisma.collegeSubject.findFirst({
      where: { id: collegeSubjectId, status: 'ACTIVE', deletedAt: null },
    });
    if (!collegeSubject) {
      return NextResponse.json(
        { success: false, message: 'Selected College Subject is invalid or inactive' },
        { status: 400 }
      );
    }

    // Verify internship subject
    const internshipSubject = await prisma.internshipSubject.findFirst({
      where: { id: internshipSubjectId, status: 'ACTIVE', deletedAt: null },
    });
    if (!internshipSubject) {
      return NextResponse.json(
        { success: false, message: 'Selected Internship Subject is invalid or inactive' },
        { status: 400 }
      );
    }

    // Securely hash password
    const passwordHash = await hashPassword(password);

    // Create user and student profile in atomic transaction
    const newUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          role: 'STUDENT',
          status: 'ACTIVE',
          collegeId,
        },
      });

      const profile = await tx.studentProfile.create({
        data: {
          userId: user.id,
          name: studentName,
          universityId,
          collegeId,
          collegeSubjectId,
          internshipSubjectId,
          startingDate: new Date(startingDate),
          durationType,
          durationValue,
          status: 'ACTIVE',
        },
      });

      return { user, profile };
    });

    // Audit log
    await createAuditLog({
      action: 'STUDENT_SELF_REGISTRATION',
      entity: 'StudentProfile',
      entityId: newUser.profile.id,
      newValue: {
        name: studentName,
        universityId,
        email,
        collegeId,
      },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({
      success: true,
      message: 'Student account registered successfully. You can now log in.',
      data: {
        id: newUser.profile.id,
        name: newUser.profile.name,
        universityId: newUser.profile.universityId,
        email: newUser.user.email,
      },
    });
  } catch (err: any) {
    console.error('Registration error:', err);
    return NextResponse.json(
      { success: false, message: 'An unexpected error occurred during registration' },
      { status: 500 }
    );
  }
}
