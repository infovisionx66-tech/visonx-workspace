import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { isAdmin, isViewOnly } from '@/lib/permissions';
import { teacherCreateSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const collegeIdParam = searchParams.get('collegeId');
    const search = searchParams.get('search');
    const status = searchParams.get('status');

    const where: any = { deletedAt: null };

    // Tenant Isolation
    if (isViewOnly(user)) {
      if (!user.collegeId) {
        return NextResponse.json({ success: true, data: [] });
      }
      where.collegeId = user.collegeId;
    } else if (isAdmin(user)) {
      if (collegeIdParam) {
        where.collegeId = collegeIdParam;
      }
    } else {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { department: { contains: search, mode: 'insensitive' } },
        { user: { username: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const teachers = await prisma.teacherProfile.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        college: { select: { id: true, name: true, code: true, status: true } },
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            status: true,
            lastLoginAt: true,
            mustChangePassword: true,
            updatedAt: true,
          },
        },
        assignedStudents: {
          include: {
            student: { select: { id: true, name: true, universityId: true } },
          },
        },
        assignedSubjects: {
          include: {
            internshipSubject: { select: { id: true, name: true } },
          },
        },
        _count: {
          select: {
            createdAssignments: { where: { deletedAt: null } },
            reviews: true,
            evaluations: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, data: teachers });
  } catch (err) {
    console.error('Fetch teachers error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch teachers' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized. Admin access required.' }, { status: 403 });
    }

    const body = await req.json();
    const parseResult = teacherCreateSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { name, email, password, phone, department, collegeId, username, subjectIds, studentIds } = parseResult.data;

    // Check college exists and is active
    const college = await prisma.college.findFirst({
      where: { id: collegeId, deletedAt: null },
    });
    if (!college) {
      return NextResponse.json({ success: false, message: 'Selected College does not exist' }, { status: 400 });
    }

    // Default username if not supplied
    const teacherUsername = (username || email.split('@')[0]).trim();

    // Check if user with this email or username already exists
    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: email.toLowerCase(), mode: 'insensitive' } },
          { username: { equals: teacherUsername, mode: 'insensitive' } },
        ],
        deletedAt: null,
      },
    });
    if (existing) {
      return NextResponse.json(
        { success: false, message: 'User with this email or username already exists' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const createdTeacher = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          email: email.toLowerCase(),
          username: teacherUsername,
          passwordHash,
          role: 'COLLEGE_TEACHER',
          collegeId: college.id,
          status: 'ACTIVE',
          mustChangePassword: true,
        },
      });

      const profile = await tx.teacherProfile.create({
        data: {
          userId: u.id,
          name,
          phone: phone || null,
          department: department || null,
          collegeId: college.id,
          status: 'ACTIVE',
        },
        include: {
          college: { select: { id: true, name: true, code: true } },
          user: { select: { id: true, username: true, email: true, status: true } },
        },
      });

      if (subjectIds && subjectIds.length > 0) {
        await tx.teacherInternshipSubject.createMany({
          data: subjectIds.map((subId) => ({
            teacherId: profile.id,
            internshipSubjectId: subId,
          })),
        });
      }

      if (studentIds && studentIds.length > 0) {
        await tx.teacherStudent.createMany({
          data: studentIds.map((stId) => ({
            teacherId: profile.id,
            studentId: stId,
            assignedById: user.id,
          })),
        });
      }

      return profile;
    });

    await createAuditLog({
      user,
      action: 'ADMIN_CREATE_TEACHER',
      entity: 'TeacherProfile',
      entityId: createdTeacher.id,
      newValue: { name, email, username: teacherUsername, department, collegeId: college.id },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({
      success: true,
      message: 'College Teacher created successfully',
      data: createdTeacher,
    });
  } catch (err: any) {
    console.error('Create teacher error:', err);
    return NextResponse.json({ success: false, message: err.message || 'Failed to create teacher' }, { status: 500 });
  }
}
