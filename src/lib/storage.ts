import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  isGoogleDriveConfigured,
  uploadToGoogleDrive,
  downloadFromGoogleDrive,
} from './google-drive';

const MAX_PDF_SIZE_BYTES = (Number(process.env.MAX_PDF_SIZE_MB) || 15) * 1024 * 1024;
const STORAGE_DIR = path.join(process.cwd(), 'storage', 'submissions');

// Ensure local storage directory exists for offline cache & backup
if (!fs.existsSync(STORAGE_DIR)) {
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export interface SavedFileResult {
  fileKey: string;
  fileName: string;
  fileSize: number;
  fileUrl: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  driveDownloadLink?: string;
  storageProvider: 'google_drive' | 'local';
}

/**
 * Validates PDF buffer magic signature, extension, and file size.
 */
export function validatePdfBuffer(buffer: Buffer, originalName: string): ValidationResult {
  // Check extension
  const ext = path.extname(originalName).toLowerCase();
  if (ext !== '.pdf') {
    return { valid: false, error: 'Only .pdf files are allowed' };
  }

  // Check file size (default 15MB)
  if (buffer.length > MAX_PDF_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size exceeds the limit of ${Number(process.env.MAX_PDF_SIZE_MB) || 15}MB`,
    };
  }

  // Check PDF magic bytes (%PDF-)
  const header = buffer.subarray(0, 5).toString('ascii');
  if (!header.startsWith('%PDF-')) {
    return { valid: false, error: 'Invalid PDF file format signature' };
  }

  return { valid: true };
}

/**
 * Validates generic document buffers (PDF, Word, Excel, PPT, text, images).
 */
export function validateDocumentBuffer(
  buffer: Buffer,
  originalName: string,
  allowedExtensions: string[] = ['.pdf', '.docx', '.doc', '.pptx', '.txt', '.zip', '.png', '.jpg', '.jpeg']
): ValidationResult {
  const ext = path.extname(originalName).toLowerCase();
  if (!allowedExtensions.includes(ext)) {
    return {
      valid: false,
      error: `File extension ${ext} is not allowed. Allowed: ${allowedExtensions.join(', ')}`,
    };
  }

  if (buffer.length > MAX_PDF_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size exceeds the limit of ${Number(process.env.MAX_PDF_SIZE_MB) || 15}MB`,
    };
  }

  return { valid: true };
}

/**
 * Saves a student submission PDF.
 * If Google Drive is configured, automatically uploads it to the user's Google Drive (15 GB free space),
 * while maintaining a local backup in storage/submissions.
 */
export async function savePdfFile(
  buffer: Buffer,
  originalName: string,
  assignmentId: string,
  studentId: string
): Promise<SavedFileResult> {
  const validation = validatePdfBuffer(buffer, originalName);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid file');
  }

  const randomHash = crypto.randomBytes(8).toString('hex');
  const safeName = path.basename(originalName).replace(/[^a-zA-Z0-9.-]/g, '_');
  const fileKey = `${assignmentId}_${studentId}_${Date.now()}_${randomHash}.pdf`;
  const filePath = path.join(STORAGE_DIR, fileKey);

  // 1. Always save local copy for instant access and resilient backup
  await fs.promises.writeFile(filePath, buffer);

  let driveFileId: string | undefined;
  let driveWebViewLink: string | undefined;
  let driveDownloadLink: string | undefined;
  let storageProvider: 'google_drive' | 'local' = 'local';

  // 2. Upload to Google Drive if configured
  if (isGoogleDriveConfigured()) {
    try {
      const driveName = `[VisionX Submission] ${safeName} (${studentId})`;
      const driveResult = await uploadToGoogleDrive({
        buffer,
        fileName: driveName,
        mimeType: 'application/pdf',
        description: `Student assignment submission for assignment ${assignmentId} by student ${studentId}`,
      });

      driveFileId = driveResult.fileId;
      driveWebViewLink = driveResult.webViewLink;
      driveDownloadLink = driveResult.webContentLink;
      storageProvider = 'google_drive';

      console.log(
        `[Google Drive Storage] Successfully uploaded submission "${safeName}" to Google Drive (ID: ${driveFileId})`
      );

      // Save metadata JSON alongside local file for mapping
      const metaPath = path.join(STORAGE_DIR, `${fileKey}.meta.json`);
      await fs.promises.writeFile(
        metaPath,
        JSON.stringify(
          {
            fileKey,
            fileName: safeName,
            driveFileId,
            driveWebViewLink,
            driveDownloadLink,
            assignmentId,
            studentId,
            uploadedAt: new Date().toISOString(),
          },
          null,
          2
        )
      );
    } catch (driveErr: any) {
      console.warn(
        `[Google Drive Storage] Cloud upload note: ${driveErr?.message || 'Drive upload unavailable'}. Safely saved to local storage fallback.`
      );
    }
  }

  const fileUrl = `/api/storage/file/${fileKey}`;

  return {
    fileKey,
    fileName: safeName,
    fileSize: buffer.length,
    fileUrl,
    driveFileId,
    driveWebViewLink,
    driveDownloadLink,
    storageProvider,
  };
}

/**
 * Saves generic documents (e.g. assignment question attachments, lesson files, project reports).
 * Automatically streams to Google Drive when configured.
 */
export async function saveDocumentFile(
  buffer: Buffer,
  originalName: string,
  category: 'assignments' | 'reports' | 'documents' = 'documents',
  metadata?: { userId?: string; subjectId?: string; description?: string }
): Promise<SavedFileResult> {
  const validation = validateDocumentBuffer(buffer, originalName);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid document');
  }

  const randomHash = crypto.randomBytes(8).toString('hex');
  const ext = path.extname(originalName) || '.pdf';
  const baseName = path.basename(originalName, ext).replace(/[^a-zA-Z0-9.-]/g, '_');
  const fileKey = `${category}_${Date.now()}_${randomHash}${ext}`;
  const safeName = `${baseName}${ext}`;
  const filePath = path.join(STORAGE_DIR, fileKey);

  // Write local backup
  await fs.promises.writeFile(filePath, buffer);

  let driveFileId: string | undefined;
  let driveWebViewLink: string | undefined;
  let driveDownloadLink: string | undefined;
  let storageProvider: 'google_drive' | 'local' = 'local';

  if (isGoogleDriveConfigured()) {
    try {
      const mimeType = ext === '.pdf' ? 'application/pdf' : 'application/octet-stream';
      const driveResult = await uploadToGoogleDrive({
        buffer,
        fileName: `[VisionX ${category.toUpperCase()}] ${safeName}`,
        mimeType,
        description: metadata?.description || `Uploaded document category: ${category}`,
      });

      driveFileId = driveResult.fileId;
      driveWebViewLink = driveResult.webViewLink;
      driveDownloadLink = driveResult.webContentLink;
      storageProvider = 'google_drive';

      const metaPath = path.join(STORAGE_DIR, `${fileKey}.meta.json`);
      await fs.promises.writeFile(
        metaPath,
        JSON.stringify(
          {
            fileKey,
            fileName: safeName,
            driveFileId,
            driveWebViewLink,
            driveDownloadLink,
            category,
            metadata,
            uploadedAt: new Date().toISOString(),
          },
          null,
          2
        )
      );
    } catch (driveErr: any) {
      console.warn(
        `[Google Drive Storage] Cloud upload note: ${driveErr?.message || 'Drive upload unavailable'}. Safely saved to local storage fallback.`
      );
    }
  }

  return {
    fileKey,
    fileName: safeName,
    fileSize: buffer.length,
    fileUrl: `/api/storage/file/${fileKey}`,
    driveFileId,
    driveWebViewLink,
    driveDownloadLink,
    storageProvider,
  };
}

/**
 * Retrieves a file stream for download or in-app preview.
 * Checks local storage first; if missing locally, streams directly from Google Drive.
 */
export async function getPdfFileStream(fileKey: string): Promise<{
  stream: NodeJS.ReadableStream;
  size?: number;
  mimeType?: string;
} | null> {
  const sanitizedKey = path.basename(fileKey);
  const filePath = path.join(STORAGE_DIR, sanitizedKey);

  // 1. Check local filesystem
  if (fs.existsSync(filePath)) {
    const stat = await fs.promises.stat(filePath);
    const stream = fs.createReadStream(filePath);
    return { stream, size: stat.size, mimeType: 'application/pdf' };
  }

  // 2. Check metadata file for Google Drive file ID
  const metaPath = path.join(STORAGE_DIR, `${sanitizedKey}.meta.json`);
  if (fs.existsSync(metaPath) && isGoogleDriveConfigured()) {
    try {
      const meta = JSON.parse(await fs.promises.readFile(metaPath, 'utf-8'));
      if (meta.driveFileId) {
        const driveStream = await downloadFromGoogleDrive(meta.driveFileId);
        return {
          stream: driveStream.stream,
          mimeType: driveStream.mimeType,
        };
      }
    } catch (err) {
      console.error('Failed reading metadata or streaming from Google Drive:', err);
    }
  }

  return null;
}
