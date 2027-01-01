import { describe, expect, it } from "vitest";
import { PiiMasker } from "./piiMasker";

describe("PiiMasker (client)", () => {
  it("masks 16-digit credit/debit card numbers without emitting literal $4", () => {
    const maskedSpaced = PiiMasker.maskCardNumber("Card 4111 2222 3333 4444");
    const maskedDashed = PiiMasker.maskCardNumber("Card 4111-2222-3333-4444");
    const maskedPlain = PiiMasker.maskCardNumber("Card 4111222233334444");

    expect(maskedSpaced).toBe("Card ****-****-****-4444");
    expect(maskedDashed).toBe("Card ****-****-****-4444");
    expect(maskedPlain).toBe("Card ****-****-****-4444");
    expect(maskedSpaced).not.toContain("$4");
  });

  it("does not corrupt 12-digit Aadhaar numbers when calling maskCardNumber", () => {
    const raw = "Aadhaar 2345 6789 0123";
    expect(PiiMasker.maskCardNumber(raw)).toBe(raw);
    expect(PiiMasker.maskAadhaar(raw)).toBe("Aadhaar XXXXXXXX0123");
  });

  it("sanitizes mixed PII accurately in sanitizeAll()", () => {
    const narrative = [
      "Card: 4532 0151 1283 0366",
      "Aadhaar: 2345 6789 0123",
      "PAN: ABCDE1234F",
      "Mobile: +91 9876543210",
      "UPI: victim@okaxis",
    ].join(" | ");

    const { sanitized, stats } = PiiMasker.sanitizeAll(narrative);

    expect(sanitized).toContain("****-****-****-0366");
    expect(sanitized).toContain("XXXXXXXX0123");
    expect(sanitized).toContain("AB***F");
    expect(sanitized).toContain("+91 ******3210");
    expect(sanitized).toContain("v***@okaxis");
    expect(sanitized).not.toContain("$4");
    expect(stats.cardCount).toBe(1);
    expect(stats.aadhaarCount).toBe(1);
    expect(stats.panCount).toBe(1);
    expect(stats.mobileCount).toBe(1);
    expect(stats.upiCount).toBe(1);
  });
});
