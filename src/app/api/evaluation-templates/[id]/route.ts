import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdmin } from '@/lib/permissions';
import { evaluationTemplateSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { id } = params;
    const template = await prisma.evaluationTemplate.findUnique({
      where: { id, deletedAt: null },
      include: {
        categories: { orderBy: { orderIndex: 'asc' } },
        internshipSubject: true,
      },
    });

    if (!template) {
      return NextResponse.json({ success: false, message: 'Template not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: template });
  } catch (err) {
    console.error('Fetch template error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch template' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id } = params;
    const body = await req.json();
    const parseResult = evaluationTemplateSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, message: 'Validation failed', errors: parseResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { name, description, internshipSubjectId, passingMarks, categories } = parseResult.data;
    const totalMarks = categories.reduce((sum, c) => sum + c.maxScore, 0);

    const updated = await prisma.$transaction(async (tx) => {
      const t = await tx.evaluationTemplate.update({
        where: { id },
        data: {
          name,
          description: description || null,
          internshipSubjectId: internshipSubjectId || null,
          totalMarks,
          passingMarks,
        },
      });

      await tx.evaluationTemplateCategory.deleteMany({ where: { templateId: id } });
      await tx.evaluationTemplateCategory.createMany({
        data: categories.map((c, idx) => ({
          templateId: id,
          name: c.name,
          maxScore: c.maxScore,
          orderIndex: c.orderIndex || idx + 1,
        })),
      });

      return t;
    });

    await createAuditLog({
      user,
      action: 'UPDATE_EVALUATION_TEMPLATE',
      entity: 'EvaluationTemplate',
      entityId: id,
      newValue: { name, totalMarks },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Template updated', data: updated });
  } catch (err) {
    console.error('Update template error:', err);
    return NextResponse.json({ success: false, message: 'Failed to update template' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

    const { id } = params;
    await prisma.evaluationTemplate.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await createAuditLog({
      user,
      action: 'DELETE_EVALUATION_TEMPLATE',
      entity: 'EvaluationTemplate',
      entityId: id,
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Template deleted' });
  } catch (err) {
    console.error('Delete template error:', err);
    return NextResponse.json({ success: false, message: 'Failed to delete template' }, { status: 500 });
  }
}
