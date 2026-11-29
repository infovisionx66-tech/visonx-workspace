import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { isGoogleDriveConfigured, getGoogleDriveQuota } from '@/lib/google-drive';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ success: false, message: 'Unauthenticated' }, { status: 401 });
    }

    const configured = isGoogleDriveConfigured();
    if (!configured) {
      return NextResponse.json({
        success: true,
        configured: false,
        message: 'Google Drive is not yet configured. Local storage is currently active.',
        setupGuide: {
          step1: 'Create a Google Cloud Project and enable Google Drive API',
          step2: 'Create a Service Account and download the credentials JSON key',
          step3: 'In Google Drive, create a folder and share it with the Service Account email as Editor',
          step4: 'Add GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_SERVICE_ACCOUNT_KEY, and GOOGLE_DRIVE_FOLDER_ID to .env',
        },
      });
    }

    // If configured, fetch storage quota
    try {
      const quota = await getGoogleDriveQuota();
      return NextResponse.json({
        success: true,
        configured: true,
        storageProvider: 'google_drive',
        quota,
        folderId: process.env.GOOGLE_DRIVE_FOLDER_ID || 'Root Drive',
        message: `Google Drive is connected! ${quota.freeFormatted} available of ${quota.limitFormatted} total space (${quota.percentUsed}% used).`,
      });
    } catch (quotaErr: any) {
      return NextResponse.json({
        success: false,
        configured: true,
        message: `Google Drive credentials found, but authentication failed: ${quotaErr?.message || 'Check your service account key and folder permissions'}`,
        error: quotaErr?.message,
      });
    }
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Failed to check Google Drive status' },
      { status: 500 }
    );
  }
}
