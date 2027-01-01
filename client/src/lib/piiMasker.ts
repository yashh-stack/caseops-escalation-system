/**
 * Indian PII Masker & Data Minimization Utility
 * Strictly adheres to DPDP Act 2023 & UIDAI Circulars on Aadhaar / PAN / Card Data minimization.
 */

export type MaskStats = {
  aadhaarCount: number;
  panCount: number;
  cardCount: number;
  mobileCount: number;
  upiCount: number;
  accountCount: number;
};

export class PiiMasker {
  static maskAadhaar(raw: string): string {
    return raw.replace(/\b(\d{4})[\s\-]?(\d{4})[\s\-]?(\d{4})\b/g, "XXXXXXXX$3");
  }

  static maskPan(raw: string): string {
    return raw.replace(/\b([A-Z]{2})[A-Z]{3}(\d{4})([A-Z])\b/g, "$1***$3");
  }

  static maskCardNumber(raw: string): string {
    return raw.replace(/\b(\d{4})[\s\-]?(\d{4})[\s\-]?(\d{4})[\s\-]?(\d{4})\b/g, "****-****-****-$4");
  }

  static maskMobile(raw: string): string {
    return raw.replace(/(?:\+91[\-\s]?)?[6-9]\d{5}(\d{4})\b/g, "+91 ******$1");
  }

  static maskUpiId(raw: string): string {
    return raw.replace(/([a-zA-Z0-9_\.\-]{1})[a-zA-Z0-9_\.\-]+@([a-zA-Z0-9\-]+)/g, "$1***@$2");
  }

  static maskBankAccount(raw: string): string {
    return raw.replace(/\b(\d{5,14})(\d{4})\b/g, "******$2");
  }

  static sanitizeAll(text: string): { sanitized: string; stats: MaskStats } {
    let sanitized = text;

    const cardMatches = sanitized.match(/\b(\d{4})[\s\-]?(\d{4})[\s\-]?(\d{4})[\s\-]?(\d{4})\b/g) || [];
    sanitized = this.maskCardNumber(sanitized);

    const aadhaarMatches = sanitized.match(/\b(\d{4})[\s\-]?(\d{4})[\s\-]?(\d{4})\b/g) || [];
    sanitized = this.maskAadhaar(sanitized);

    const panMatches = sanitized.match(/\b([A-Z]{2})[A-Z]{3}(\d{4})([A-Z])\b/g) || [];
    sanitized = this.maskPan(sanitized);

    const mobileMatches = sanitized.match(/(?:\+91[\-\s]?)?[6-9]\d{5}(\d{4})\b/g) || [];
    sanitized = this.maskMobile(sanitized);

    const upiMatches = sanitized.match(/([a-zA-Z0-9_\.\-]{1})[a-zA-Z0-9_\.\-]+@([a-zA-Z0-9\-]+)/g) || [];
    sanitized = this.maskUpiId(sanitized);

    const accountMatches = sanitized.match(/\b(\d{5,14})(\d{4})\b/g) || [];
    sanitized = this.maskBankAccount(sanitized);

    return {
      sanitized,
      stats: {
        cardCount: cardMatches.length,
        aadhaarCount: aadhaarMatches.length,
        panCount: panMatches.length,
        mobileCount: mobileMatches.length,
        upiCount: upiMatches.length,
        accountCount: accountMatches.length,
      },
    };
  }
}
