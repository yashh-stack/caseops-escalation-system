export interface UploadValidationResult {
  isValid: boolean;
  sanitizedFileName?: string;
  detectedMimeType?: string;
  error?: string;
}

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB statutory portal limit

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp'
]);

export class UploadValidator {
  /**
   * Validates file upload against size, filename security, and magic bytes.
   */
  static validate(
    fileName: string,
    fileBuffer: Buffer,
    declaredMimeType: string
  ): UploadValidationResult {
    // 1. File Size Verification
    if (!fileBuffer || fileBuffer.length === 0) {
      return { isValid: false, error: 'File buffer is empty' };
    }
    if (fileBuffer.length > MAX_FILE_SIZE_BYTES) {
      return {
        isValid: false,
        error: `File size exceeds 5MB statutory portal limit (received ${(fileBuffer.length / (1024 * 1024)).toFixed(2)} MB)`
      };
    }

    // 2. Strict Filename & Double-Extension Verification
    const trimmedName = fileName.trim();
    if (/[\/\\]|\.\./.test(trimmedName)) {
      return { isValid: false, error: 'Path traversal characters detected in filename' };
    }

    const segments = trimmedName.split('.');
    if (segments.length < 2) {
      return { isValid: false, error: 'File must have an explicit extension' };
    }
    if (segments.length > 2) {
      return { isValid: false, error: 'Double file extensions are strictly prohibited for portal upload safety' };
    }

    const ext = segments[segments.length - 1].toLowerCase();
    const allowedExts = ['pdf', 'jpg', 'jpeg', 'png', 'webp'];
    if (!allowedExts.includes(ext)) {
      return { isValid: false, error: `Disallowed extension '.${ext}'. Allowed: ${allowedExts.join(', ')}` };
    }

    // 3. Magic Bytes Inspection
    const detectedMime = this.detectMagicBytes(fileBuffer);
    if (!detectedMime) {
      return { isValid: false, error: 'Unrecognized file binary signature (magic bytes mismatch)' };
    }

    if (!ALLOWED_MIME_TYPES.has(declaredMimeType) || detectedMime !== declaredMimeType) {
      return {
        isValid: false,
        error: `MIME type spoofing detected: declared '${declaredMimeType}' but magic bytes indicate '${detectedMime}'`
      };
    }

    // Safe sanitized filename (alphanumeric + safe symbols)
    const sanitizedFileName = trimmedName.replace(/[^a-zA-Z0-9_\-\.]/g, '_');

    return {
      isValid: true,
      sanitizedFileName,
      detectedMimeType: detectedMime
    };
  }

  private static detectMagicBytes(buf: Buffer): string | null {
    if (buf.length < 4) return null;

    // PDF: %PDF (25 50 44 46)
    if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
      return 'application/pdf';
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (buf.length >= 8 &&
        buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47 &&
        buf[4] === 0x0D && buf[5] === 0x0A && buf[6] === 0x1A && buf[7] === 0x0A) {
      return 'image/png';
    }

    // JPEG: FF D8 FF
    if (buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) {
      return 'image/jpeg';
    }

    // WEBP: RIFF....WEBP
    if (buf.length >= 12 &&
        buf.toString('ascii', 0, 4) === 'RIFF' &&
        buf.toString('ascii', 8, 12) === 'WEBP') {
      return 'image/webp';
    }

    return null;
  }
}
