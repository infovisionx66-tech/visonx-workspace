import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canEvaluateStudent, isAdmin } from '@/lib/permissions';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { id } = params;
    const evaluation = await prisma.evaluation.findUnique({
      where: { id, deletedAt: null },
      include: {
        student: {
          include: {
            college: true,
            collegeSubject: true,
            internshipSubject: true,
          },
        },
        template: {
          include: {
            categories: { orderBy: { orderIndex: 'asc' } },
          },
        },
        teacher: { select: { id: true, name: true, department: true } },
        scores: true,
      },
    });

    if (!evaluation) {
      return NextResponse.json({ success: false, message: 'Evaluation not found' }, { status: 404 });
    }

    // Role check: Student can only see if published and if it is their own
    if (user.role === 'STUDENT') {
      if (evaluation.studentId !== user.studentProfileId || evaluation.status !== 'PUBLISHED') {
        return NextResponse.json({ success: false, message: 'Evaluation pending or restricted' }, { status: 403 });
      }
    }

    return NextResponse.json({ success: true, data: evaluation });
  } catch (err) {
    console.error('Fetch evaluation error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch evaluation' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id } = params;
    const existing = await prisma.evaluation.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Evaluation not found' }, { status: 404 });
    }

    await prisma.evaluation.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await createAuditLog({
      user,
      action: 'DELETE_EVALUATION',
      entity: 'Evaluation',
      entityId: id,
      previousValue: existing,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Evaluation deleted' });
  } catch (err) {
    console.error('Delete evaluation error:', err);
    return NextResponse.json({ success: false, message: 'Failed to delete evaluation' }, { status: 500 });
  }
}
