import { webcrypto } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { decryptEvidenceInBrowser, encryptEvidenceInBrowser, VAULT_KDF_ITERATIONS } from "../client/src/lib/cryptoVault";
import { measureClientTransport } from "../client/src/lib/performance";
import { calculateSlaState, slaTemplates } from "../client/src/lib/slaTemplates";

beforeAll(() => {
  Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
});

describe("advanced CaseOps controls", () => {
  it("encrypts a browser file with versioned AES-GCM metadata and retains no passphrase output", async () => {
    const blob = new Blob(["caseops confidential record"], { type: "text/plain" }) as Blob & { name: string };
    blob.name = "record.txt";
    const encrypted = await encryptEvidenceInBrowser(blob as File, "a secure vault passphrase");
    expect(encrypted.version).toBe("caseops-aes-gcm-1");
    expect(encrypted.kdfIterations).toBe(VAULT_KDF_ITERATIONS);
    expect(encrypted.plaintextSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(encrypted.ivBase64).not.toBe("");
    expect(encrypted.saltBase64).not.toBe("");
    expect(encrypted.dataBase64).not.toContain("caseops confidential record");
    const ciphertext = Buffer.from(encrypted.dataBase64, "base64");
    const roundTrip = await decryptEvidenceInBrowser({ ciphertext: ciphertext.buffer.slice(ciphertext.byteOffset, ciphertext.byteOffset + ciphertext.byteLength) as ArrayBuffer, passphrase: "a secure vault passphrase", saltBase64: encrypted.saltBase64, ivBase64: encrypted.ivBase64, expectedPlaintextSha256: encrypted.plaintextSha256 });
    expect(new TextDecoder().decode(roundTrip.plaintext)).toBe("caseops confidential record");
  });

  it("calculates escalation states without treating operator reminders as statutory rules", () => {
    const now = new Date("2026-08-18T00:00:00Z");
    expect(calculateSlaState(new Date("2026-08-22T00:00:00Z"), now)).toBe("green");
    expect(calculateSlaState(new Date("2026-08-19T12:00:00Z"), now)).toBe("amber");
    expect(calculateSlaState(new Date("2026-08-17T00:00:00Z"), now)).toBe("escalation");
    expect(slaTemplates.find(template => template.id === "epfo")?.basis).toBe("operator_reminder");
  });

  it("returns a safe empty performance snapshot when no browser transport entries exist", () => {
    const snapshot = measureClientTransport();
    expect(snapshot.apiRequests).toBeGreaterThanOrEqual(0);
    expect(snapshot.capturedAt).toBeInstanceOf(Date);
  });
});
