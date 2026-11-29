import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { isAdmin } from '@/lib/permissions';
import { evaluationTemplateSchema } from '@/validations';
import { createAuditLog } from '@/lib/audit';

export async function GET() {
  try {
    const templates = await prisma.evaluationTemplate.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        internshipSubject: { select: { id: true, name: true } },
        categories: { orderBy: { orderIndex: 'asc' } },
        _count: { select: { evaluations: true } },
      },
    });

    return NextResponse.json({ success: true, data: templates });
  } catch (err) {
    console.error('Fetch templates error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch templates' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || !isAdmin(user)) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
    }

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

    const template = await prisma.$transaction(async (tx) => {
      const t = await tx.evaluationTemplate.create({
        data: {
          name,
          description: description || null,
          internshipSubjectId: internshipSubjectId || null,
          totalMarks,
          passingMarks,
          categories: {
            create: categories.map((c, idx) => ({
              name: c.name,
              maxScore: c.maxScore,
              orderIndex: c.orderIndex || idx + 1,
            })),
          },
        },
        include: { categories: true },
      });
      return t;
    });

    await createAuditLog({
      user,
      action: 'CREATE_EVALUATION_TEMPLATE',
      entity: 'EvaluationTemplate',
      entityId: template.id,
      newValue: { name, totalMarks, categoryCount: categories.length },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    return NextResponse.json({ success: true, message: 'Evaluation template created', data: template });
  } catch (err) {
    console.error('Create template error:', err);
    return NextResponse.json({ success: false, message: 'Failed to create template' }, { status: 500 });
  }
}
