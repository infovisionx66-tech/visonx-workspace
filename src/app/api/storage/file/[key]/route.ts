import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import { getCurrentUser } from '@/lib/auth';
import { getStoredFile } from '@/lib/storage';

export async function GET(req: NextRequest, { params }: { params: { key: string } }) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthorized access to file' }, { status: 401 });
    }

    const sanitizedKey = path.basename(params.key);
    const { searchParams } = new URL(req.url);
    const isDownload = searchParams.get('download') === 'true';
    const redirectDirect = searchParams.get('redirect') === 'true';

    const stored = await getStoredFile(sanitizedKey);
    if (!stored) {
      return NextResponse.json({ success: false, message: 'File not found' }, { status: 404 });
    }

    if (redirectDirect && stored.driveWebViewLink) {
      return NextResponse.redirect(stored.driveWebViewLink);
    }

    const disposition = isDownload ? 'attachment' : 'inline';
    const headers: Record<string, string> = {
      'Content-Type': stored.mimeType || 'application/pdf',
      'Content-Disposition': `${disposition}; filename="${encodeURIComponent(stored.fileName)}"`,
      'Cache-Control': 'private, max-age=3600',
      'Accept-Ranges': 'bytes',
    };

    if (stored.buffer) {
      headers['Content-Length'] = String(stored.buffer.length);
      return new NextResponse(new Uint8Array(stored.buffer), {
        status: 200,
        headers,
      });
    }

    if (stored.stream) {
      const nodeStream = stored.stream;
      const webStream = new ReadableStream({
        start(controller) {
          nodeStream.on('data', (chunk) => controller.enqueue(chunk));
          nodeStream.on('end', () => controller.close());
          nodeStream.on('error', (err) => controller.error(err));
        },
      });

      return new NextResponse(webStream, {
        status: 200,
        headers,
      });
    }

    return NextResponse.json({ success: false, message: 'File content unavailable' }, { status: 404 });
  } catch (err) {
    console.error('File retrieval error:', err);
    return NextResponse.json({ success: false, message: 'Failed to retrieve file' }, { status: 500 });
  }
}
