import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { canReviewSubmission } from '@/lib/permissions';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { id } = params;

    const submission = await prisma.submission.findUnique({
      where: { id },
      include: {
        assignment: {
          include: {
            teacher: { select: { id: true, name: true } },
            internshipSubject: { select: { id: true, name: true } },
          },
        },
        student: {
          include: {
            college: true,
            collegeSubject: true,
            internshipSubject: true,
          },
        },
        versions: {
          orderBy: { versionNumber: 'desc' },
        },
        reviews: {
          include: {
            teacher: { select: { id: true, name: true } },
          },
          orderBy: { reviewedAt: 'desc' },
        },
      },
    });

    if (!submission) {
      return NextResponse.json({ success: false, message: 'Submission not found' }, { status: 404 });
    }

    // Authorization check
    if (user.role === 'STUDENT' && submission.studentId !== user.studentProfileId) {
      return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    }

    if (user.role === 'TEACHER') {
      const allowed = await canReviewSubmission(user, id);
      if (!allowed) {
        return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
      }
    }

    return NextResponse.json({ success: true, data: submission });
  } catch (err) {
    console.error('Fetch submission error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch submission' }, { status: 500 });
  }
}
