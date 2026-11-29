import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getCurrentUser } from '@/lib/auth';
import { isGoogleDriveConfigured, downloadFromGoogleDrive } from '@/lib/google-drive';

const STORAGE_DIR = path.join(process.cwd(), 'storage', 'submissions');

export async function GET(req: NextRequest, { params }: { params: { key: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized access to file' }, { status: 401 });
    }

    const { key } = params;
    const sanitizedKey = path.basename(key);
    const filePath = path.join(STORAGE_DIR, sanitizedKey);
    const metaPath = path.join(STORAGE_DIR, `${sanitizedKey}.meta.json`);

    const { searchParams } = new URL(req.url);
    const isDownload = searchParams.get('download') === 'true';
    const redirectDirect = searchParams.get('redirect') === 'true';

    // Check metadata for Google Drive details
    let meta: any = null;
    if (fs.existsSync(metaPath)) {
      try {
        meta = JSON.parse(await fs.promises.readFile(metaPath, 'utf-8'));
      } catch {
        // ignore parse error
      }
    }

    // Direct redirect to Google Drive if requested
    if (redirectDirect && meta?.driveWebViewLink) {
      return NextResponse.redirect(meta.driveWebViewLink);
    }

    // 1. If local file exists, serve it directly
    if (fs.existsSync(filePath)) {
      const fileBuffer = await fs.promises.readFile(filePath);
      const fileName = meta?.fileName || sanitizedKey;
      const disposition = isDownload ? 'attachment' : 'inline';

      return new NextResponse(fileBuffer, {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `${disposition}; filename="${encodeURIComponent(fileName)}"`,
          'Cache-Control': 'private, max-age=3600',
        },
      });
    }

    // 2. If not local, stream directly from Google Drive
    if (meta?.driveFileId && isGoogleDriveConfigured()) {
      try {
        const driveData = await downloadFromGoogleDrive(meta.driveFileId);
        const fileName = meta?.fileName || driveData.fileName || sanitizedKey;
        const disposition = isDownload ? 'attachment' : 'inline';

        // Convert stream to Web ReadableStream
        const webStream = new ReadableStream({
          start(controller) {
            driveData.stream.on('data', (chunk) => controller.enqueue(chunk));
            driveData.stream.on('end', () => controller.close());
            driveData.stream.on('error', (err) => controller.error(err));
          },
        });

        return new NextResponse(webStream, {
          status: 200,
          headers: {
            'Content-Type': driveData.mimeType || 'application/pdf',
            'Content-Disposition': `${disposition}; filename="${encodeURIComponent(fileName)}"`,
            'Cache-Control': 'private, max-age=3600',
          },
        });
      } catch (driveErr) {
        console.error('Google Drive streaming error:', driveErr);
      }
    }

    return NextResponse.json({ success: false, message: 'File not found' }, { status: 404 });
  } catch (err) {
    console.error('File retrieval error:', err);
    return NextResponse.json({ success: false, message: 'Failed to retrieve file' }, { status: 500 });
  }
}
