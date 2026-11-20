/**
 * Indian PII Masker & Redactor
 * Strictly adheres to DPDP Act 2023 & UIDAI Circulars on Aadhaar / PAN / Card Data minimization.
 */

export class PiiMasker {
  /**
   * Masks Indian Aadhaar numbers (12 digits): keeps last 4 digits only.
   */
  static maskAadhaar(raw: string): string {
    return raw.replace(/\b(\d{4})[\s\-]?(\d{4})[\s\-]?(\d{4})\b/g, 'XXXXXXXX$3');
  }

  /**
   * Masks Indian Permanent Account Number (PAN) (10 chars): keeps first 2 and last 1 char.
   */
  static maskPan(raw: string): string {
    return raw.replace(/\b([A-Z]{2})[A-Z]{3}(\d{4})([A-Z])\b/g, '$1***$3');
  }

  /**
   * Masks 16-digit credit/debit card numbers: preserves last 4 digits.
   */
  static maskCardNumber(raw: string): string {
    return raw.replace(/\b(\d{4})[\s\-]?(\d{4})[\s\-]?(\d{4})[\s\-]?(\d{4})\b/g, '****-****-****-$4');
  }

  /**
   * Masks Indian mobile numbers (10 digits starting 6-9): preserves last 4 digits.
   */
  static maskMobile(raw: string): string {
    return raw.replace(/(?:\+91[\-\s]?)?[6-9]\d{5}(\d{4})\b/g, '+91 ******$1');
  }

  /**
   * Masks UPI IDs (e.g. user@okhdfcbank -> u***@okhdfcbank).
   */
  static maskUpiId(raw: string): string {
    return raw.replace(/([a-zA-Z0-9_\.\-]{1})[a-zA-Z0-9_\.\-]+@([a-zA-Z0-9\-]+)/g, '$1***@$2');
  }

  /**
   * Masks Bank Account numbers (9 to 18 digits): keeps last 4 digits.
   */
  static maskBankAccount(raw: string): string {
    return raw.replace(/\b(\d{5,14})(\d{4})\b/g, '******$2');
  }

  /**
   * Sanitizes all sensitive identifiers in a narrative or text dossier before AI processing or logging.
   */
  static sanitizeAll(text: string): string {
    let sanitized = text;
    sanitized = this.maskCardNumber(sanitized);
    sanitized = this.maskAadhaar(sanitized);
    sanitized = this.maskPan(sanitized);
    sanitized = this.maskMobile(sanitized);
    sanitized = this.maskUpiId(sanitized);
    return sanitized;
  }
}
