/**
 * Client-Side Upload Validator & Binary Magic Bytes Inspector
 * Enforces 5MB statutory ceiling and checks binary signatures to block MIME spoofing.
 */

export interface FileValidationResult {
  valid: boolean;
  detectedMime: string | null;
  error?: string;
  sizeFormatted: string;
}

export async function validateEvidenceFile(file: File): Promise<FileValidationResult> {
  const MAX_BYTES = 5 * 1024 * 1024; // 5MB statutory ceiling
  const sizeFormatted = (file.size / 1024 / 1024).toFixed(2) + " MB";

  // 1. Size constraint
  if (file.size > MAX_BYTES) {
    return {
      valid: false,
      detectedMime: null,
      sizeFormatted,
      error: `File size (${sizeFormatted}) exceeds statutory portal ceiling of 5.00 MB.`,
    };
  }

  // 2. Double extension blocking (e.g. .pdf.exe)
  const lowerName = file.name.toLowerCase();
  const dangerousPattern = /\.(pdf|png|jpg|jpeg)\.(exe|bat|cmd|sh|vbs|js|msi|scr|com|ps1)$/i;
  if (dangerousPattern.test(lowerName)) {
    return {
      valid: false,
      detectedMime: null,
      sizeFormatted,
      error: "Double-extension attack detected. File rejected for security compliance.",
    };
  }

  // 3. Binary Magic Bytes inspection
  const headerSlice = file.slice(0, 16);
  const buffer = await headerSlice.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  let detectedMime: string | null = null;

  // %PDF -> 0x25, 0x50, 0x44, 0x46
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    detectedMime = "application/pdf";
  }
  // PNG -> 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A
  else if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
    detectedMime = "image/png";
  }
  // JPEG -> 0xFF, 0xD8, 0xFF
  else if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    detectedMime = "image/jpeg";
  }

  if (!detectedMime) {
    return {
      valid: false,
      detectedMime: null,
      sizeFormatted,
      error: "Unrecognized binary signature. Allowed evidence types: genuine PDF (%PDF), PNG, or JPEG.",
    };
  }

  return {
    valid: true,
    detectedMime,
    sizeFormatted,
  };
}
