import { google, drive_v3 } from 'googleapis';
import { Readable } from 'stream';
import fs from 'fs';
import path from 'path';

export interface GoogleDriveUploadResult {
  fileId: string;
  fileName: string;
  fileSize: number;
  webViewLink?: string;
  webContentLink?: string;
  mimeType: string;
  folderId?: string;
}

export interface GoogleDriveQuota {
  limitBytes: number;
  usageBytes: number;
  usageInDriveBytes: number;
  usageInDriveTrashBytes: number;
  limitFormatted: string;
  usageFormatted: string;
  freeFormatted: string;
  percentUsed: number;
  userEmail?: string;
}

/**
 * Checks whether Google Drive credentials are configured via environment variables.
 */
export function isGoogleDriveConfigured(): boolean {
  // If explicitly disabled
  if (process.env.STORAGE_PROVIDER === 'local') {
    return false;
  }

  // Check Service Account Email + Key
  if (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_KEY) {
    return true;
  }

  // Check Service Account Key File Path
  if (process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH) {
    const keyPath = path.isAbsolute(process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH)
      ? process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH
      : path.join(process.cwd(), process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH);
    if (fs.existsSync(keyPath)) {
      return true;
    }
  }

  // Check default google-service-account.json in root if exists
  const defaultKeyPath = path.join(process.cwd(), 'google-service-account.json');
  if (fs.existsSync(defaultKeyPath)) {
    return true;
  }

  // Check OAuth2 Credentials
  if (
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REFRESH_TOKEN
  ) {
    return true;
  }

  return false;
}

/**
 * Builds and returns an authenticated Google Drive client instance.
 */
export async function getGoogleDriveClient(): Promise<drive_v3.Drive> {
  const scopes = [
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/drive.file',
  ];

  // 1. OAuth2 with Refresh Token (Highest priority: accesses personal 15 GB Drive quota natively)
  if (
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REFRESH_TOKEN
  ) {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      'http://localhost:3500/oauth2callback'
    );

    oauth2Client.setCredentials({
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
    });

    return google.drive({ version: 'v3', auth: oauth2Client });
  }

  // 2. Service Account via email & private key in env (for Google Workspace or Shared Drives)
  if (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_KEY) {
    // Format private key (handles both raw line breaks and escaped \n in .env)
    const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_KEY.replace(/\\n/g, '\n');

    const auth = new google.auth.JWT({
      email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      key: privateKey,
      scopes,
    });

    return google.drive({ version: 'v3', auth });
  }

  // 3. Service Account via file path
  let keyPath = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH;
  if (!keyPath) {
    const defaultPath = path.join(process.cwd(), 'google-service-account.json');
    if (fs.existsSync(defaultPath)) {
      keyPath = defaultPath;
    }
  }

  if (keyPath) {
    const resolvedPath = path.isAbsolute(keyPath) ? keyPath : path.join(process.cwd(), keyPath);
    if (fs.existsSync(resolvedPath)) {
      const auth = new google.auth.GoogleAuth({
        keyFile: resolvedPath,
        scopes,
      });
      return google.drive({ version: 'v3', auth });
    }
  }

  throw new Error(
    'Google Drive credentials are not configured. Please set GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_KEY in .env or provide google-service-account.json'
  );
}

/**
 * Formats byte values into human-readable strings (MB, GB).
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Retrieves the Google Drive storage quota (e.g. 15 GB free space usage).
 */
export async function getGoogleDriveQuota(): Promise<GoogleDriveQuota> {
  const drive = await getGoogleDriveClient();
  const res = await drive.about.get({
    fields: 'storageQuota, user',
  });

  const quota = res.data.storageQuota;
  const limit = Number(quota?.limit) || 15 * 1024 * 1024 * 1024; // Default 15 GB if unlimited
  const usage = Number(quota?.usage) || 0;
  const usageInDrive = Number(quota?.usageInDrive) || 0;
  const usageInDriveTrash = Number(quota?.usageInDriveTrash) || 0;
  const free = Math.max(0, limit - usage);

  return {
    limitBytes: limit,
    usageBytes: usage,
    usageInDriveBytes: usageInDrive,
    usageInDriveTrashBytes: usageInDriveTrash,
    limitFormatted: formatBytes(limit),
    usageFormatted: formatBytes(usage),
    freeFormatted: formatBytes(free),
    percentUsed: limit > 0 ? parseFloat(((usage / limit) * 100).toFixed(1)) : 0,
    userEmail: res.data.user?.emailAddress || undefined,
  };
}

/**
 * Uploads a buffer directly into Google Drive (in the configured folder or root).
 */
export async function uploadToGoogleDrive(params: {
  buffer: Buffer;
  fileName: string;
  mimeType?: string;
  folderId?: string;
  description?: string;
  makePublic?: boolean;
}): Promise<GoogleDriveUploadResult> {
  const drive = await getGoogleDriveClient();
  const targetFolderId = params.folderId || process.env.GOOGLE_DRIVE_FOLDER_ID;
  const mimeType = params.mimeType || 'application/pdf';

  const fileMetadata: drive_v3.Schema$File = {
    name: params.fileName,
    description: params.description || 'Uploaded via VisionX ERP',
    parents: targetFolderId ? [targetFolderId] : undefined,
  };

  const media = {
    mimeType,
    body: Readable.from(params.buffer),
  };

  let response;
  try {
    response = await drive.files.create({
      requestBody: fileMetadata,
      media,
      fields: 'id, name, size, webViewLink, webContentLink, mimeType, parents',
      supportsAllDrives: true,
    });
  } catch (err: any) {
    if (err?.message?.includes('Service Accounts do not have storage quota')) {
      throw new Error(
        'Google Drive Service Accounts have 0 MB personal quota. To upload directly to your 15 GB Google Drive, run: node scripts/setup-google-drive.js (or use a Google Workspace Shared Drive).'
      );
    }
    throw err;
  }

  const file = response.data;
  if (!file.id) {
    throw new Error('Google Drive upload succeeded but no file ID was returned.');
  }

  // Grant read access to the file so it can be previewed or downloaded
  const makePublic = params.makePublic !== undefined ? params.makePublic : true;
  if (makePublic) {
    try {
      await drive.permissions.create({
        fileId: file.id,
        requestBody: {
          role: 'reader',
          type: 'anyone',
        },
        supportsAllDrives: true,
      });
    } catch (permError) {
      console.warn('Could not set public permission on Google Drive file:', permError);
    }
  }

  return {
    fileId: file.id,
    fileName: file.name || params.fileName,
    fileSize: Number(file.size) || params.buffer.length,
    webViewLink: file.webViewLink || `https://drive.google.com/file/d/${file.id}/view`,
    webContentLink: file.webContentLink || `https://drive.google.com/uc?export=download&id=${file.id}`,
    mimeType: file.mimeType || mimeType,
    folderId: targetFolderId,
  };
}

/**
 * Downloads a file from Google Drive as a readable stream.
 */
export async function downloadFromGoogleDrive(fileId: string): Promise<{
  stream: NodeJS.ReadableStream;
  mimeType: string;
  fileName?: string;
}> {
  const drive = await getGoogleDriveClient();

  // Get metadata
  const meta = await drive.files.get({
    fileId,
    fields: 'id, name, mimeType',
    supportsAllDrives: true,
  });

  // Get stream
  const response = await drive.files.get(
    { fileId, alt: 'media', supportsAllDrives: true },
    { responseType: 'stream' }
  );

  return {
    stream: response.data as NodeJS.ReadableStream,
    mimeType: meta.data.mimeType || 'application/pdf',
    fileName: meta.data.name || undefined,
  };
}

/**
 * Deletes a file from Google Drive.
 */
export async function deleteFromGoogleDrive(fileId: string): Promise<void> {
  const drive = await getGoogleDriveClient();
  await drive.files.delete({
    fileId,
    supportsAllDrives: true,
  });
}
