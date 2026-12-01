import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { Readable } from 'stream';
import prisma from './prisma';
import {
  isGoogleDriveConfigured,
  uploadToGoogleDrive,
  downloadFromGoogleDrive,
} from './google-drive';

const MAX_PDF_SIZE_BYTES = (Number(process.env.MAX_PDF_SIZE_MB) || 15) * 1024 * 1024;

let storedFileTableEnsured = false;

export function getStorageDir(): string {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), 'visionx-submissions');
  }
  return path.join(process.cwd(), 'storage', 'submissions');
}

export function getMimeTypeFromExt(fileNameOrExt: string): string {
  const ext = (fileNameOrExt.startsWith('.') ? fileNameOrExt : path.extname(fileNameOrExt)).toLowerCase();
  switch (ext) {
    case '.pdf':
      return 'application/pdf';
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.txt':
      return 'text/plain; charset=utf-8';
    case '.zip':
      return 'application/zip';
    case '.doc':
      return 'application/msword';
    case '.docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case '.pptx':
      return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    default:
      return 'application/octet-stream';
  }
}

async function ensureStoredFileTable(): Promise<void> {
  if (storedFileTableEnsured) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "StoredFile" (
        "id" TEXT NOT NULL,
        "fileKey" TEXT NOT NULL,
        "fileName" TEXT NOT NULL,
        "mimeType" TEXT NOT NULL DEFAULT 'application/pdf',
        "fileSize" INTEGER NOT NULL,
        "data" BYTEA,
        "storageProvider" TEXT NOT NULL DEFAULT 'database',
        "driveFileId" TEXT,
        "driveWebViewLink" TEXT,
        "driveDownloadLink" TEXT,
        "category" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("id")
      );
    `);
    await prisma.$executeRawUnsafe(
      `CREATE UNIQUE INDEX IF NOT EXISTS "StoredFile_fileKey_key" ON "StoredFile"("fileKey");`
    );
    storedFileTableEnsured = true;
  } catch (err) {
    console.warn('[Storage] Could not auto-ensure StoredFile table:', err);
  }
}

async function persistStoredFile(params: {
  fileKey: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  data: Buffer;
  storageProvider: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  driveDownloadLink?: string;
  category?: string;
}): Promise<boolean> {
  const payload = {
    fileKey: params.fileKey,
    fileName: params.fileName,
    mimeType: params.mimeType,
    fileSize: params.fileSize,
    data: new Uint8Array(params.data) as unknown as Buffer,
    storageProvider: params.storageProvider,
    driveFileId: params.driveFileId ?? null,
    driveWebViewLink: params.driveWebViewLink ?? null,
    driveDownloadLink: params.driveDownloadLink ?? null,
    category: params.category ?? null,
  };

  try {
    await prisma.storedFile.upsert({
      where: { fileKey: params.fileKey },
      create: payload,
      update: payload,
    });
    return true;
  } catch (err: any) {
    if (err?.code === 'P2021' || String(err?.message || '').includes('StoredFile')) {
      await ensureStoredFileTable();
      try {
        await prisma.storedFile.upsert({
          where: { fileKey: params.fileKey },
          create: payload,
          update: payload,
        });
        return true;
      } catch (retryErr) {
        console.error('[Storage] Failed persisting file to database after table ensure:', retryErr);
        return false;
      }
    }
    console.error('[Storage] Failed persisting file to database:', err);
    return false;
  }
}

async function writeLocalCacheBestEffort(
  fileKey: string,
  buffer: Buffer,
  meta?: Record<string, any>
): Promise<boolean> {
  try {
    const dir = getStorageDir();
    if (!fs.existsSync(dir)) {
      await fs.promises.mkdir(dir, { recursive: true });
    }
    await fs.promises.writeFile(path.join(dir, fileKey), buffer);
    if (meta) {
      await fs.promises.writeFile(
        path.join(dir, `${fileKey}.meta.json`),
        JSON.stringify(meta, null, 2)
      );
    }
    return true;
  } catch (err: any) {
    console.warn(`[Storage] Local cache skipped (${err?.code || err?.message || 'unavailable'})`);
    return false;
  }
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
  storageProvider: 'google_drive' | 'database' | 'local';
}

export interface RetrievedFileResult {
  fileKey: string;
  fileName: string;
  mimeType: string;
  fileSize?: number;
  buffer?: Buffer;
  stream?: NodeJS.ReadableStream;
  driveFileId?: string | null;
  driveWebViewLink?: string | null;
  driveDownloadLink?: string | null;
}

/**
 * Validates PDF buffer magic signature, extension, and file size.
 */
export function validatePdfBuffer(buffer: Buffer, originalName: string): ValidationResult {
  const ext = path.extname(originalName).toLowerCase();
  if (ext !== '.pdf') {
    return { valid: false, error: 'Only .pdf files are allowed' };
  }

  if (buffer.length > MAX_PDF_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size exceeds the limit of ${Number(process.env.MAX_PDF_SIZE_MB) || 15}MB`,
    };
  }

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
 * Persists bytes in PostgreSQL (Vercel-safe across serverless invocations),
 * optionally uploads to Google Drive if configured, and writes local cache best-effort.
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

  let driveFileId: string | undefined;
  let driveWebViewLink: string | undefined;
  let driveDownloadLink: string | undefined;
  let storageProvider: 'google_drive' | 'database' | 'local' = 'database';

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
    } catch (driveErr: any) {
      console.warn(
        `[Google Drive Storage] Cloud upload note: ${driveErr?.message || 'Drive upload unavailable'}. Persisting in database storage.`
      );
    }
  }

  const dbSaved = await persistStoredFile({
    fileKey,
    fileName: safeName,
    mimeType: 'application/pdf',
    fileSize: buffer.length,
    data: buffer,
    storageProvider,
    driveFileId,
    driveWebViewLink,
    driveDownloadLink,
    category: 'submissions',
  });

  const localSaved = await writeLocalCacheBestEffort(fileKey, buffer, {
    fileKey,
    fileName: safeName,
    mimeType: 'application/pdf',
    driveFileId,
    driveWebViewLink,
    driveDownloadLink,
    assignmentId,
    studentId,
    uploadedAt: new Date().toISOString(),
  });

  if (!dbSaved && !driveFileId && !localSaved) {
    throw new Error('Unable to store uploaded PDF in cloud database or storage.');
  }

  if (!dbSaved && !driveFileId && localSaved) {
    storageProvider = 'local';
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
 * Saves generic documents (e.g. assignment question attachments, lesson files, project reports).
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
  const mimeType = getMimeTypeFromExt(ext);

  let driveFileId: string | undefined;
  let driveWebViewLink: string | undefined;
  let driveDownloadLink: string | undefined;
  let storageProvider: 'google_drive' | 'database' | 'local' = 'database';

  if (isGoogleDriveConfigured()) {
    try {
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
    } catch (driveErr: any) {
      console.warn(
        `[Google Drive Storage] Cloud upload note: ${driveErr?.message || 'Drive upload unavailable'}. Persisting in database storage.`
      );
    }
  }

  const dbSaved = await persistStoredFile({
    fileKey,
    fileName: safeName,
    mimeType,
    fileSize: buffer.length,
    data: buffer,
    storageProvider,
    driveFileId,
    driveWebViewLink,
    driveDownloadLink,
    category,
  });

  const localSaved = await writeLocalCacheBestEffort(fileKey, buffer, {
    fileKey,
    fileName: safeName,
    mimeType,
    driveFileId,
    driveWebViewLink,
    driveDownloadLink,
    category,
    metadata,
    uploadedAt: new Date().toISOString(),
  });

  if (!dbSaved && !driveFileId && !localSaved) {
    throw new Error('Unable to store uploaded document in cloud database or storage.');
  }

  if (!dbSaved && !driveFileId && localSaved) {
    storageProvider = 'local';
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
 * Retrieves an uploaded file from PostgreSQL StoredFile, local storage fallback, or Google Drive.
 */
export async function getStoredFile(fileKey: string): Promise<RetrievedFileResult | null> {
  const sanitizedKey = path.basename(fileKey);

  // 1. Check PostgreSQL StoredFile table first (works reliably across all Vercel serverless instances)
  try {
    const dbFile = await prisma.storedFile.findUnique({
      where: { fileKey: sanitizedKey },
    });

    if (dbFile) {
      if (dbFile.data) {
        return {
          fileKey: sanitizedKey,
          fileName: dbFile.fileName || sanitizedKey,
          mimeType: dbFile.mimeType || getMimeTypeFromExt(sanitizedKey),
          fileSize: dbFile.fileSize,
          buffer: Buffer.from(dbFile.data),
          driveFileId: dbFile.driveFileId,
          driveWebViewLink: dbFile.driveWebViewLink,
          driveDownloadLink: dbFile.driveDownloadLink,
        };
      }

      if (dbFile.driveFileId && isGoogleDriveConfigured()) {
        const driveData = await downloadFromGoogleDrive(dbFile.driveFileId);
        return {
          fileKey: sanitizedKey,
          fileName: dbFile.fileName || driveData.fileName || sanitizedKey,
          mimeType: dbFile.mimeType || driveData.mimeType || getMimeTypeFromExt(sanitizedKey),
          fileSize: dbFile.fileSize,
          stream: driveData.stream,
          driveFileId: dbFile.driveFileId,
          driveWebViewLink: dbFile.driveWebViewLink,
          driveDownloadLink: dbFile.driveDownloadLink,
        };
      }
    }
  } catch (dbErr) {
    console.warn('[Storage] Database file lookup note:', dbErr);
  }

  // 2. Fallback to local disk storage (dev / legacy local files)
  const candidateDirs = Array.from(
    new Set([getStorageDir(), path.join(process.cwd(), 'storage', 'submissions')])
  );

  for (const dir of candidateDirs) {
    const filePath = path.join(dir, sanitizedKey);
    const metaPath = path.join(dir, `${sanitizedKey}.meta.json`);

    let meta: any = null;
    try {
      if (fs.existsSync(metaPath)) {
        meta = JSON.parse(await fs.promises.readFile(metaPath, 'utf-8'));
      }
    } catch {
      // ignore invalid meta
    }

    try {
      if (fs.existsSync(filePath)) {
        const fileBuffer = await fs.promises.readFile(filePath);
        return {
          fileKey: sanitizedKey,
          fileName: meta?.fileName || sanitizedKey,
          mimeType: meta?.mimeType || getMimeTypeFromExt(meta?.fileName || sanitizedKey),
          fileSize: fileBuffer.length,
          buffer: fileBuffer,
          driveFileId: meta?.driveFileId,
          driveWebViewLink: meta?.driveWebViewLink,
          driveDownloadLink: meta?.driveDownloadLink,
        };
      }
    } catch {
      // ignore fs read errors
    }

    if (meta?.driveFileId && isGoogleDriveConfigured()) {
      try {
        const driveData = await downloadFromGoogleDrive(meta.driveFileId);
        return {
          fileKey: sanitizedKey,
          fileName: meta?.fileName || driveData.fileName || sanitizedKey,
          mimeType: meta?.mimeType || driveData.mimeType || getMimeTypeFromExt(sanitizedKey),
          stream: driveData.stream,
          driveFileId: meta.driveFileId,
          driveWebViewLink: meta.driveWebViewLink,
          driveDownloadLink: meta.driveDownloadLink,
        };
      } catch (driveErr) {
        console.error('Google Drive streaming error:', driveErr);
      }
    }
  }

  return null;
}

/**
 * Retrieves a file stream for download or in-app preview.
 */
export async function getPdfFileStream(fileKey: string): Promise<{
  stream: NodeJS.ReadableStream;
  size?: number;
  mimeType?: string;
} | null> {
  const file = await getStoredFile(fileKey);
  if (!file) return null;

  if (file.buffer) {
    return {
      stream: Readable.from(file.buffer),
      size: file.buffer.length,
      mimeType: file.mimeType,
    };
  }

  if (file.stream) {
    return {
      stream: file.stream,
      size: file.fileSize,
      mimeType: file.mimeType,
    };
  }

  return null;
}
