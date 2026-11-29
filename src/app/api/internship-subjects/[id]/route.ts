import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdmin } from '@/lib/permissions';
import { internshipSubjectSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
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

    const { id } = params;
    const existing = await prisma.internshipSubject.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Internship subject not found' }, { status: 404 });
    }

    const { name, description, status, durationOptionIds } = parseResult.data;

    const updated = await prisma.$transaction(async (tx) => {
      const sub = await tx.internshipSubject.update({
        where: { id },
        data: {
          name,
          description: description || null,
          status,
        },
      });

      if (durationOptionIds) {
        await tx.internshipSubjectDurationOption.deleteMany({
          where: { internshipSubjectId: id },
        });

        if (durationOptionIds.length > 0) {
          await tx.internshipSubjectDurationOption.createMany({
            data: durationOptionIds.map((optId) => ({
              internshipSubjectId: id,
              durationOptionId: optId,
            })),
          });
        }
      }

      return sub;
    });

    await createAuditLog({
      user,
      action: 'UPDATE_INTERNSHIP_SUBJECT',
      entity: 'InternshipSubject',
      entityId: id,
      previousValue: existing,
      newValue: updated,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Internship Subject updated successfully', data: updated });
  } catch (err) {
    console.error('Update internship subject error:', err);
    return NextResponse.json({ success: false, message: 'Failed to update internship subject' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id } = params;
    const existing = await prisma.internshipSubject.findUnique({
      where: { id },
      include: { _count: { select: { students: { where: { deletedAt: null } } } } },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'Internship subject not found' }, { status: 404 });
    }

    if (existing._count.students > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Cannot delete subject because ${existing._count.students} active student(s) are enrolled. Deactivate instead.`,
        },
        { status: 400 }
      );
    }

    await prisma.internshipSubject.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await createAuditLog({
      user,
      action: 'DELETE_INTERNSHIP_SUBJECT',
      entity: 'InternshipSubject',
      entityId: id,
      previousValue: existing,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Internship subject deleted successfully' });
  } catch (err) {
    console.error('Delete internship subject error:', err);
    return NextResponse.json({ success: false, message: 'Failed to delete internship subject' }, { status: 500 });
  }
}
