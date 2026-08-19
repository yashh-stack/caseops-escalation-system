export const VAULT_KDF_ITERATIONS = 310_000;

const encoder = new TextEncoder();

function bytesToBase64(bytes: Uint8Array) {
  const chunkSize = 0x8000;
  let binary = "";
  for (let start = 0; start < bytes.length; start += chunkSize) {
    binary += Array.from(bytes.subarray(start, Math.min(start + chunkSize, bytes.length)), byte => String.fromCharCode(byte)).join("");
  }
  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function deriveVaultKey(passphrase: string, salt: Uint8Array, usages: KeyUsage[]) {
  if (passphrase.length < 12) throw new Error("Use a vault passphrase of at least 12 characters.");
  const material = await crypto.subtle.importKey("raw", encoder.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt.buffer as ArrayBuffer, iterations: VAULT_KDF_ITERATIONS, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, usages);
}

export async function sha256Hex(data: ArrayBuffer | Uint8Array) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const digestInput = new Uint8Array(bytes.byteLength);
  digestInput.set(bytes);
  const hash = await crypto.subtle.digest("SHA-256", digestInput.buffer as ArrayBuffer);
  return Array.from(new Uint8Array(hash)).map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function encryptEvidenceInBrowser(file: File, passphrase: string) {
  if (!crypto?.subtle) throw new Error("Web Crypto is unavailable in this browser.");
  const plaintext = new Uint8Array(await file.arrayBuffer());
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveVaultKey(passphrase, salt, ["encrypt"]);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext.buffer as ArrayBuffer));
  return {
    dataBase64: bytesToBase64(ciphertext),
    plaintextSha256: await sha256Hex(plaintext),
    saltBase64: bytesToBase64(salt),
    ivBase64: bytesToBase64(iv),
    kdfIterations: VAULT_KDF_ITERATIONS,
    version: "caseops-aes-gcm-1" as const,
  };
}

export async function decryptEvidenceInBrowser(input: { ciphertext: ArrayBuffer; passphrase: string; saltBase64: string; ivBase64: string; expectedPlaintextSha256?: string | null }) {
  if (!crypto?.subtle) throw new Error("Web Crypto is unavailable in this browser.");
  const salt = base64ToBytes(input.saltBase64);
  const iv = base64ToBytes(input.ivBase64);
  const key = await deriveVaultKey(input.passphrase, salt, ["decrypt"]);
  const plaintext = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv.buffer as ArrayBuffer }, key, input.ciphertext));
  const actualPlaintextSha256 = await sha256Hex(plaintext);
  if (input.expectedPlaintextSha256 && actualPlaintextSha256 !== input.expectedPlaintextSha256) throw new Error("Decryption completed but the original SHA-256 manifest did not match.");
  return { plaintext, actualPlaintextSha256 };
}
