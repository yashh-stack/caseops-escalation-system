import { describe, expect, it } from "vitest";
import {
  createEncryptedEvidenceEnvelope,
  decryptEvidenceEnvelope,
} from "./cryptoEnvelope";

describe("encrypted evidence envelope", () => {
  it("encrypts both plaintext and metadata and recovers them only with the passphrase", async () => {
    const file = new File(["private body"], "identity-document.pdf", {
      type: "application/pdf",
    });
    const envelope = await createEncryptedEvidenceEnvelope(
      file,
      { source: "Secure source", description: "Neutral private description" },
      "correct horse battery staple"
    );
    const rawCiphertext = new TextDecoder().decode(envelope.ciphertext);
    expect(rawCiphertext).not.toContain("private body");
    expect(envelope.metadataCiphertextBase64).not.toContain(
      "identity-document.pdf"
    );
    const opened = await decryptEvidenceEnvelope({
      ciphertext: envelope.ciphertext,
      metadataCiphertextBase64: envelope.metadataCiphertextBase64,
      metadataIvBase64: envelope.metadataIvBase64,
      payloadIvBase64: envelope.payloadIvBase64,
      saltBase64: envelope.saltBase64,
      expectedCiphertextSha256: envelope.ciphertextSha256,
      passphrase: "correct horse battery staple",
    });
    expect(new TextDecoder().decode(opened.payload)).toBe("private body");
    expect(opened.metadata.fileName).toBe("identity-document.pdf");
  });

  it("fails closed for a wrong passphrase and tampered ciphertext", async () => {
    const file = new File(["private body"], "evidence.txt", {
      type: "text/plain",
    });
    const envelope = await createEncryptedEvidenceEnvelope(
      file,
      { source: "Source", description: "Description" },
      "correct horse battery staple"
    );
    await expect(
      decryptEvidenceEnvelope({
        ciphertext: envelope.ciphertext,
        metadataCiphertextBase64: envelope.metadataCiphertextBase64,
        metadataIvBase64: envelope.metadataIvBase64,
        payloadIvBase64: envelope.payloadIvBase64,
        saltBase64: envelope.saltBase64,
        expectedCiphertextSha256: envelope.ciphertextSha256,
        passphrase: "wrong passphrase here",
      })
    ).rejects.toThrow();
    const tampered = Uint8Array.from(envelope.ciphertext);
    tampered[0] ^= 1;
    await expect(
      decryptEvidenceEnvelope({
        ciphertext: tampered,
        metadataCiphertextBase64: envelope.metadataCiphertextBase64,
        metadataIvBase64: envelope.metadataIvBase64,
        payloadIvBase64: envelope.payloadIvBase64,
        saltBase64: envelope.saltBase64,
        expectedCiphertextSha256: envelope.ciphertextSha256,
        passphrase: "correct horse battery staple",
      })
    ).rejects.toThrow("Ciphertext integrity check failed.");
  });
});
