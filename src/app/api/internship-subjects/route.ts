import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdmin } from '@/lib/permissions';
import { internshipSubjectSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const activeOnly = searchParams.get('activeOnly') === 'true';

    const where: any = { deletedAt: null };
    if (activeOnly) {
      where.status = 'ACTIVE';
    }

    const subjects = await prisma.internshipSubject.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        durationOptions: {
          include: {
            durationOption: true,
          },
        },
        _count: {
          select: {
            students: { where: { deletedAt: null } },
            assignments: { where: { deletedAt: null } },
            teachers: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, data: subjects });
  } catch (err) {
    console.error('Fetch internship subjects error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch internship subjects' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const body = await req.json();
    const parseResult = internshipSubjectSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { name, description, status, durationOptionIds } = parseResult.data;

    const existing = await prisma.internshipSubject.findFirst({
      where: { name, deletedAt: null },
    });
    if (existing) {
      return NextResponse.json({ success: false, message: 'Internship subject name already exists' }, { status: 409 });
    }

    const subject = await prisma.$transaction(async (tx) => {
      const created = await tx.internshipSubject.create({
        data: { name, description: description || null, status },
      });

      if (durationOptionIds && durationOptionIds.length > 0) {
        await tx.internshipSubjectDurationOption.createMany({
          data: durationOptionIds.map((optId) => ({
            internshipSubjectId: created.id,
            durationOptionId: optId,
          })),
        });
      }

      return created;
    });

    await createAuditLog({
      user,
      action: 'CREATE_INTERNSHIP_SUBJECT',
      entity: 'InternshipSubject',
      entityId: subject.id,
      newValue: subject,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Internship Subject created successfully', data: subject });
  } catch (err) {
    console.error('Create internship subject error:', err);
    return NextResponse.json({ success: false, message: 'Failed to create internship subject' }, { status: 500 });
  }
}
