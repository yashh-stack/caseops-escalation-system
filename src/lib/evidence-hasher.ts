import { createHash } from 'node:crypto';

/**
 * Computes deterministic SHA-256 hash of an evidence buffer or string.
 */
export function computeSha256(data: Buffer | string): string {
  const hash = createHash('sha256');
  hash.update(data);
  return hash.digest('hex');
}

/**
 * Computes tamper-evident chain hash for chronological timeline events.
 * H(current_event_payload + previous_chain_hash)
 */
export function computeChainHash(currentPayload: string, previousHash: string = ''): string {
  const hash = createHash('sha256');
  hash.update(`${previousHash}:${currentPayload}`);
  return hash.digest('hex');
}

/**
 * Validates integrity of an evidence payload against recorded hash.
 */
export function verifyIntegrity(data: Buffer | string, recordedHash: string): boolean {
  if (!recordedHash || recordedHash.length !== 64) {
    return false;
  }
  const actualHash = computeSha256(data);
  return actualHash.toLowerCase() === recordedHash.toLowerCase();
}
