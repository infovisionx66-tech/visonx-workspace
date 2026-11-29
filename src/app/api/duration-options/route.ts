import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdmin } from '@/lib/permissions';
import { durationOptionSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') as 'HOURS' | 'DAYS' | null;
    const activeOnly = searchParams.get('activeOnly') === 'true';

    const where: any = {};
    if (type) where.type = type;
    if (activeOnly) where.status = 'ACTIVE';

    const options = await prisma.durationOption.findMany({
      where,
      orderBy: [{ type: 'asc' }, { value: 'asc' }],
    });

    return NextResponse.json({ success: true, data: options });
  } catch (err) {
    console.error('Fetch duration options error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch duration options' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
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

    const { type, value, label, status } = parseResult.data;

    const existing = await prisma.durationOption.findFirst({
      where: { type, value },
    });
    if (existing) {
      return NextResponse.json(
        { success: false, message: `Duration option for ${value} ${type} already exists` },
        { status: 409 }
      );
    }

    const option = await prisma.durationOption.create({
      data: { type, value, label, status },
    });

    await createAuditLog({
      user,
      action: 'CREATE_DURATION_OPTION',
      entity: 'DurationOption',
      entityId: option.id,
      newValue: option,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Duration option created', data: option });
  } catch (err) {
    console.error('Create duration option error:', err);
    return NextResponse.json({ success: false, message: 'Failed to create duration option' }, { status: 500 });
  }
}
