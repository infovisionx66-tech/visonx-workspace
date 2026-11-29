import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { savePdfFile } from '@/lib/storage';
import { createAuditLog } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const assignmentId = searchParams.get('assignmentId');
    const studentId = searchParams.get('studentId');
    const status = searchParams.get('status') as any;

    const where: any = {};
    if (assignmentId) where.assignmentId = assignmentId;
    if (status) where.status = status;

    // RBAC logic
    if (user.role === 'STUDENT') {
      where.studentId = user.studentProfileId;
    } else if (user.role === 'TEACHER' && user.teacherProfileId) {
      where.OR = [
        { assignment: { teacherId: user.teacherProfileId } },
        { student: { teachers: { some: { teacherId: user.teacherProfileId } } } },
      ];
      if (studentId) where.studentId = studentId;
    } else if (studentId) {
      where.studentId = studentId;
    }

    const submissions = await prisma.submission.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        assignment: { select: { id: true, title: true, maxMarks: true, deadline: true } },
        student: {
          select: {
            id: true,
            name: true,
            universityId: true,
            college: { select: { name: true } },
          },
        },
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
    });

    return NextResponse.json({ success: true, data: submissions });
  } catch (err) {
    console.error('Fetch submissions error:', err);
    return NextResponse.json({ success: false, message: 'Failed to fetch submissions' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user || user.role !== 'STUDENT' || !user.studentProfileId) {
      return NextResponse.json(
        { success: false, message: 'Only registered students can upload submissions' },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const assignmentId = formData.get('assignmentId') as string | null;

    if (!file || !assignmentId) {
      return NextResponse.json(
        { success: false, message: 'Missing file or assignmentId' },
        { status: 400 }
      );
    }

    // Verify assignment exists and is assigned to student (or in student's subject track)
    let studentAssignment = await prisma.studentAssignment.findUnique({
      where: {
        assignmentId_studentId: {
          assignmentId,
          studentId: user.studentProfileId,
        },
      },
    });

    if (!studentAssignment) {
      const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId } });
      const student = await prisma.studentProfile.findUnique({ where: { id: user.studentProfileId } });

      if (assignment && student && assignment.internshipSubjectId === student.internshipSubjectId) {
        studentAssignment = await prisma.studentAssignment.create({
          data: {
            assignmentId,
            studentId: user.studentProfileId,
            status: 'PENDING',
          },
        });
      }
    }

    if (!studentAssignment) {
      return NextResponse.json(
        { success: false, message: 'This assignment is not assigned to your account' },
        { status: 403 }
      );
    }

    // Read bytes & validate PDF
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Save to object storage
    const savedFile = await savePdfFile(
      buffer,
      file.name,
      assignmentId,
      user.studentProfileId
    );

    // Check if previous submission exists
    const existingSubmission = await prisma.submission.findUnique({
      where: {
        assignmentId_studentId: {
          assignmentId,
          studentId: user.studentProfileId,
        },
      },
      include: { versions: true },
    });

    let submission;
    if (existingSubmission) {
      const nextVersion = existingSubmission.currentVersion + 1;

      submission = await prisma.submission.update({
        where: { id: existingSubmission.id },
        data: {
          currentVersion: nextVersion,
          status: 'SUBMITTED',
          marks: null,
          feedback: null,
          reviewedAt: null,
          reviewedById: null,
        },
      });

      await prisma.submissionVersion.create({
        data: {
          submissionId: existingSubmission.id,
          versionNumber: nextVersion,
          fileKey: savedFile.fileKey,
          fileName: savedFile.fileName,
          fileSize: savedFile.fileSize,
          mimeType: 'application/pdf',
          fileUrl: savedFile.fileUrl,
          status: 'SUBMITTED',
          uploadedById: user.id,
        },
      });

      await prisma.studentAssignment.update({
        where: {
          assignmentId_studentId: {
            assignmentId,
            studentId: user.studentProfileId!,
          },
        },
        data: { status: 'SUBMITTED' },
      });
    } else {
      submission = await prisma.submission.create({
        data: {
          assignmentId,
          studentId: user.studentProfileId!,
          currentVersion: 1,
          status: 'SUBMITTED',
          versions: {
            create: [
              {
                versionNumber: 1,
                fileKey: savedFile.fileKey,
                fileName: savedFile.fileName,
                fileSize: savedFile.fileSize,
                mimeType: 'application/pdf',
                fileUrl: savedFile.fileUrl,
                status: 'SUBMITTED',
                uploadedById: user.id,
              },
            ],
          },
        },
      });

      await prisma.studentAssignment.update({
        where: {
          assignmentId_studentId: {
            assignmentId,
            studentId: user.studentProfileId!,
          },
        },
        data: { status: 'SUBMITTED' },
      });
    }

    await createAuditLog({
      user,
      action: 'UPLOAD_SUBMISSION_VERSION',
      entity: 'Submission',
      entityId: submission.id,
      newValue: {
        assignmentId,
        version: submission.currentVersion,
        fileName: savedFile.fileName,
        fileSize: savedFile.fileSize,
        storageProvider: savedFile.storageProvider,
        driveFileId: savedFile.driveFileId,
      },
      ipAddress: req.headers.get('x-forwarded-for') || '127.0.0.1',
    });

    const isDrive = savedFile.storageProvider === 'google_drive';
    return NextResponse.json({
      success: true,
      message: `Assignment work (Version ${submission.currentVersion}) uploaded successfully${isDrive ? ' to Google Drive' : ''}!`,
      data: {
        ...submission,
        driveWebViewLink: savedFile.driveWebViewLink,
        driveFileId: savedFile.driveFileId,
      },
    });
  } catch (err: any) {
    console.error('Submission upload error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to upload PDF work' },
      { status: 500 }
    );
  }
}
