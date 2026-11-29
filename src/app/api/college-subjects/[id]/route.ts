import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdmin } from '@/lib/permissions';
import { collegeSubjectSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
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

    const { id } = params;
    const existing = await prisma.collegeSubject.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, message: 'College subject not found' }, { status: 404 });
    }

    const updated = await prisma.collegeSubject.update({
      where: { id },
      data: {
        name: parseResult.data.name,
        code: parseResult.data.code || null,
        collegeId: parseResult.data.collegeId || null,
        status: parseResult.data.status,
      },
    });

    await createAuditLog({
      user,
      action: 'UPDATE_COLLEGE_SUBJECT',
      entity: 'CollegeSubject',
      entityId: id,
      previousValue: existing,
      newValue: updated,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Subject updated successfully', data: updated });
  } catch (err) {
    console.error('Update college subject error:', err);
    return NextResponse.json({ success: false, message: 'Failed to update subject' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id } = params;
    const existing = await prisma.collegeSubject.findUnique({
      where: { id },
      include: { _count: { select: { students: { where: { deletedAt: null } } } } },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'Subject not found' }, { status: 404 });
    }

    if (existing._count.students > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Cannot delete subject because ${existing._count.students} active student(s) are associated with it. Deactivate instead.`,
        },
        { status: 400 }
      );
    }

    await prisma.collegeSubject.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await createAuditLog({
      user,
      action: 'DELETE_COLLEGE_SUBJECT',
      entity: 'CollegeSubject',
      entityId: id,
      previousValue: existing,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Subject deleted successfully' });
  } catch (err) {
    console.error('Delete college subject error:', err);
    return NextResponse.json({ success: false, message: 'Failed to delete subject' }, { status: 500 });
  }
}
