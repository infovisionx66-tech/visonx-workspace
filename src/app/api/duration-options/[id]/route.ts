import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdmin } from '@/lib/permissions';
import { durationOptionSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const body = await req.json();
    const parseResult = durationOptionSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { id } = params;
    const existing = await prisma.durationOption.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Option not found' }, { status: 404 });
    }

    const updated = await prisma.durationOption.update({
      where: { id },
      data: parseResult.data,
    });

    await createAuditLog({
      user,
      action: 'UPDATE_DURATION_OPTION',
      entity: 'DurationOption',
      entityId: id,
      previousValue: existing,
      newValue: updated,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Option updated successfully', data: updated });
  } catch (err) {
    console.error('Update duration option error:', err);
    return NextResponse.json({ success: false, message: 'Failed to update option' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id } = params;
    await prisma.durationOption.delete({ where: { id } });

    await createAuditLog({
      user,
      action: 'DELETE_DURATION_OPTION',
      entity: 'DurationOption',
      entityId: id,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Duration option deleted' });
  } catch (err) {
    console.error('Delete duration option error:', err);
    return NextResponse.json({ success: false, message: 'Failed to delete duration option' }, { status: 500 });
  }
}
