import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdmin } from '@/lib/permissions';
import { collegeSubjectSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const collegeId = searchParams.get('collegeId');
    const activeOnly = searchParams.get('activeOnly') === 'true';

    const where: any = { deletedAt: null };
    if (activeOnly) {
      where.status = 'ACTIVE';
    }

    if (collegeId) {
      // Subjects associated with this specific college OR universal subjects (collegeId is null)
      where.OR = [{ collegeId }, { collegeId: null }];
    }

    const subjects = await prisma.collegeSubject.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        college: { select: { id: true, name: true, code: true } },
        _count: { select: { students: { where: { deletedAt: null } } } },
      },
    });

    return NextResponse.json({ success: true, data: subjects });
  } catch (err) {
    console.error('Fetch college subjects error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch college subjects' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const body = await req.json();
    const parseResult = collegeSubjectSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { name, code, collegeId, status } = parseResult.data;

    const subject = await prisma.collegeSubject.create({
      data: {
        name,
        code: code || null,
        collegeId: collegeId || null,
        status,
      },
      include: { college: true },
    });

    await createAuditLog({
      user,
      action: 'CREATE_COLLEGE_SUBJECT',
      entity: 'CollegeSubject',
      entityId: subject.id,
      newValue: subject,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Subject created successfully', data: subject });
  } catch (err) {
    console.error('Create college subject error:', err);
    return NextResponse.json({ success: false, message: 'Failed to create college subject' }, { status: 500 });
  }
}
