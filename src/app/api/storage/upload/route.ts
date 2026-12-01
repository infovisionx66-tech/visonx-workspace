import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { saveDocumentFile } from '@/lib/storage';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const category = (formData.get('category') as 'assignments' | 'reports' | 'documents') || 'documents';
    const description = (formData.get('description') as string) || undefined;

    if (!file) {
      return NextResponse.json({ success: false, message: 'No file uploaded' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const saved = await saveDocumentFile(buffer, file.name, category, {
      userId: user.id,
      description,
    });

    return NextResponse.json({
      success: true,
      message: `Document saved successfully (${
        saved.storageProvider === 'google_drive'
          ? 'Uploaded to Google Drive'
          : saved.storageProvider === 'database'
          ? 'Saved to Cloud Storage'
          : 'Stored locally'
      })`,
      data: {
        fileKey: saved.fileKey,
        fileName: saved.fileName,
        fileSize: saved.fileSize,
        fileUrl: saved.fileUrl,
        driveFileId: saved.driveFileId,
        driveWebViewLink: saved.driveWebViewLink,
        driveDownloadLink: saved.driveDownloadLink,
        storageProvider: saved.storageProvider,
      },
    });
  } catch (err: any) {
    console.error('Document upload error:', err);
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to upload document' },
      { status: 500 }
    );
  }
}
