import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { isAdmin, hasRole, isViewOnly } from '@/lib/permissions';
import { registerSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !hasRole(user, ['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'COLLEGE', 'COLLEGE_TEACHER'])) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '10')));
    const search = searchParams.get('search') || '';
    const collegeIdParam = searchParams.get('collegeId');
    const collegeSubjectId = searchParams.get('collegeSubjectId');
    const internshipSubjectId = searchParams.get('internshipSubjectId');
    const status = searchParams.get('status');
    const durationType = searchParams.get('durationType');
    const teacherId = searchParams.get('teacherId');

    const where: any = {
      deletedAt: null,
    };

    // Tenant Isolation: College and College Teacher are strictly restricted to their own college
    if (user.role === 'COLLEGE_TEACHER') {
      if (!user.collegeId) {
        return NextResponse.json({
          success: true,
          data: [],
          pagination: { page, pageSize, total: 0, totalPages: 0 },
        });
      }
      where.collegeId = user.collegeId;
      // Strict Department Scoping: Teacher can only view students from their corresponding department
      if (user.collegeSubjectId) {
        where.collegeSubjectId = user.collegeSubjectId;
      } else if (user.department) {
        where.collegeSubject = { name: { equals: user.department, mode: 'insensitive' } };
      }
    } else if (user.role === 'COLLEGE') {
      if (!user.collegeId) {
        return NextResponse.json({
          success: true,
          data: [],
          pagination: { page, pageSize, total: 0, totalPages: 0 },
        });
      }
      where.collegeId = user.collegeId;
    } else if (collegeIdParam) {
      where.collegeId = collegeIdParam;
    }

    // Role-based filtering: If legacy teacher with assigned students
    if (user.role === 'TEACHER' && user.teacherProfileId) {
      where.OR = [
        { teachers: { some: { teacherId: user.teacherProfileId } } },
        {
          internshipSubject: {
            teachers: { some: { teacherId: user.teacherProfileId } },
          },
        },
      ];
    } else if (teacherId) {
      where.teachers = { some: { teacherId } };
    }

    if (search) {
      where.AND = [
        {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { universityId: { contains: search, mode: 'insensitive' } },
            { user: { email: { contains: search, mode: 'insensitive' } } },
          ],
        },
      ];
    }

    if (collegeSubjectId && user.role !== 'COLLEGE_TEACHER') where.collegeSubjectId = collegeSubjectId;
    if (internshipSubjectId) where.internshipSubjectId = internshipSubjectId;
    if (status) where.status = status;
    if (durationType) where.durationType = durationType;

    const total = await prisma.studentProfile.count({ where });

    const students = await prisma.studentProfile.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        user: { select: { id: true, email: true, status: true, lastLoginAt: true } },
        college: { select: { id: true, name: true, code: true } },
        collegeSubject: { select: { id: true, name: true, code: true } },
        internshipSubject: { select: { id: true, name: true } },
        teachers: {
          include: {
            teacher: { select: { id: true, name: true } },
          },
        },
        _count: {
          select: {
            submissions: true,
            attendances: true,
            evaluations: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: students,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (err) {
    console.error('Fetch students error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch students' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized. Admin access required.' }, { status: 403 });
    }

    const body = await req.json();
    const parseResult = registerSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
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

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ success: false, message: 'Email already exists' }, { status: 409 });
    }

    const existingUniv = await prisma.studentProfile.findUnique({ where: { universityId } });
    if (existingUniv) {
      return NextResponse.json({ success: false, message: 'University ID already exists' }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);

    const created = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          email,
          passwordHash,
          role: 'STUDENT',
          status: 'ACTIVE',
          mustChangePassword: true,
        },
      });

      const profile = await tx.studentProfile.create({
        data: {
          userId: u.id,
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
        include: {
          college: true,
          collegeSubject: true,
          internshipSubject: true,
        },
      });

      return profile;
    });

    await createAuditLog({
      user,
      action: 'ADMIN_CREATE_STUDENT',
      entity: 'StudentProfile',
      entityId: created.id,
      newValue: { name: studentName, universityId, email },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({
      success: true,
      message: 'Student account created successfully',
      data: created,
    });
  } catch (err) {
    console.error('Admin create student error:', err);
    return NextResponse.json({ success: false, message: 'Failed to create student' }, { status: 500 });
  }
}
