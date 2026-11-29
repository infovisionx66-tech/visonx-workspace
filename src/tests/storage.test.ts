import { describe, it, expect } from 'vitest';
import { validatePdfBuffer } from '@/lib/storage';

describe('Storage & PDF Security Validation Tests', () => {
  it('should accept valid PDF buffer with %PDF- header', () => {
    const validPdfBuffer = Buffer.from('%PDF-1.4\n%test content\n%%EOF');
    const result = validatePdfBuffer(validPdfBuffer, 'student_work.pdf');

    expect(result.valid).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it('should reject non-PDF file extension', () => {
    const buffer = Buffer.from('%PDF-1.4\nfake');
    const result = validatePdfBuffer(buffer, 'malicious.exe');

    expect(result.valid).toBe(false);
    expect(result.error).toContain('Only .pdf files are allowed');
  });

  it('should reject invalid file header even with .pdf extension', () => {
    const textBuffer = Buffer.from('Plain text file masquerading as a PDF');
    const result = validatePdfBuffer(textBuffer, 'fake.pdf');

    expect(result.valid).toBe(false);
    expect(result.error).toContain('Invalid PDF file format signature');
  });

  it('should reject oversized PDF files', () => {
    // 20MB buffer exceeding 15MB default
    const hugeBuffer = Buffer.alloc(20 * 1024 * 1024);
    hugeBuffer.write('%PDF-');

    const result = validatePdfBuffer(hugeBuffer, 'large_file.pdf');
    expect(result.valid).toBe(false);
    expect(result.error).toContain('exceeds the limit');
  });
});
