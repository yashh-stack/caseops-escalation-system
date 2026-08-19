const TEXT = new TextEncoder();
const KDF_ITERATIONS = 600_000;

export type PrivateMetadata = {
  fileName: string;
  mimeType: string;
  source: string;
  description: string;
  capturedAt?: string;
  plaintextSha256: string;
};
export type EncryptedEvidenceEnvelope = {
  encryptionVersion: "caseops-pbkdf2-aes-gcm-2";
  metadataCiphertextBase64: string;
  metadataIvBase64: string;
  payloadIvBase64: string;
  saltBase64: string;
  kdfIterations: number;
  ciphertext: Uint8Array;
  ciphertextSha256: string;
};

function bytesToBase64(bytes: Uint8Array) {
  let result = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    result += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + 0x8000))
    );
  return btoa(result);
}
function base64ToBytes(value: string) {
  const decoded = atob(value);
  return Uint8Array.from(decoded, character => character.charCodeAt(0));
}
function bytesForCrypto(bytes: Uint8Array): ArrayBuffer {
  return Uint8Array.from(bytes).buffer as ArrayBuffer;
}
async function sha256Hex(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest("SHA-256", bytesForCrypto(bytes));
  return Array.from(new Uint8Array(digest), byte =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}
async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
  usage: KeyUsage[]
) {
  if (passphrase.length < 12)
    throw new Error("Use a vault passphrase of at least 12 characters.");
  const material = await crypto.subtle.importKey(
    "raw",
    bytesForCrypto(TEXT.encode(passphrase)),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: bytesForCrypto(salt),
      iterations: KDF_ITERATIONS,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    usage
  );
}

export async function createEncryptedEvidenceEnvelope(
  file: File,
  metadata: Omit<PrivateMetadata, "fileName" | "mimeType" | "plaintextSha256">,
  passphrase: string
): Promise<EncryptedEvidenceEnvelope> {
  if (!crypto?.subtle)
    throw new Error("Web Crypto is unavailable in this browser.");
  const plaintext = new Uint8Array(await file.arrayBuffer());
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const metadataIv = crypto.getRandomValues(new Uint8Array(12));
  const payloadIv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, ["encrypt"]);
  const privateMetadata: PrivateMetadata = {
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
    source: metadata.source,
    description: metadata.description,
    capturedAt: metadata.capturedAt,
    plaintextSha256: await sha256Hex(plaintext),
  };
  const metadataCiphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: bytesForCrypto(metadataIv) },
      key,
      bytesForCrypto(TEXT.encode(JSON.stringify(privateMetadata)))
    )
  );
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: bytesForCrypto(payloadIv) },
      key,
      bytesForCrypto(plaintext)
    )
  );
  return {
    encryptionVersion: "caseops-pbkdf2-aes-gcm-2",
    metadataCiphertextBase64: bytesToBase64(metadataCiphertext),
    metadataIvBase64: bytesToBase64(metadataIv),
    payloadIvBase64: bytesToBase64(payloadIv),
    saltBase64: bytesToBase64(salt),
    kdfIterations: KDF_ITERATIONS,
    ciphertext,
    ciphertextSha256: await sha256Hex(ciphertext),
  };
}

export async function decryptEvidenceEnvelope(input: {
  ciphertext: Uint8Array;
  metadataCiphertextBase64: string;
  metadataIvBase64: string;
  payloadIvBase64: string;
  saltBase64: string;
  expectedCiphertextSha256: string;
  passphrase: string;
}) {
  if ((await sha256Hex(input.ciphertext)) !== input.expectedCiphertextSha256)
    throw new Error("Ciphertext integrity check failed.");
  const key = await deriveKey(
    input.passphrase,
    base64ToBytes(input.saltBase64),
    ["decrypt"]
  );
  const metadataBytes = new Uint8Array(
    await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: bytesForCrypto(base64ToBytes(input.metadataIvBase64)),
      },
      key,
      bytesForCrypto(base64ToBytes(input.metadataCiphertextBase64))
    )
  );
  const metadata = JSON.parse(
    new TextDecoder().decode(metadataBytes)
  ) as PrivateMetadata;
  const payload = new Uint8Array(
    await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: bytesForCrypto(base64ToBytes(input.payloadIvBase64)),
      },
      key,
      bytesForCrypto(input.ciphertext)
    )
  );
  if ((await sha256Hex(payload)) !== metadata.plaintextSha256)
    throw new Error("Plaintext integrity check failed.");
  return { metadata, payload };
}
