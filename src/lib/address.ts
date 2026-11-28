import { bech32 } from "@scure/base";

/** Bech32 human-readable prefix for QoreChain accounts. */
export const QOR_PREFIX = "qor";
/** Account addresses carry a 20-byte payload. */
export const QOR_ADDRESS_BYTES = 20;

export type AddressCheck = { valid: true; address: string } | { valid: false };

/**
 * Checks that `input` is a QoreChain account address: valid bech32 checksum,
 * prefix "qor" and 20 bytes of data. Returns the canonical lowercase form.
 * Pure and framework-free so the backend can reuse it.
 */
export function checkQorAddress(input: string): AddressCheck {
  const text = input.trim();
  if (!text) return { valid: false };
  try {
    const { prefix, bytes } = bech32.decodeToBytes(text);
    if (prefix !== QOR_PREFIX || bytes.length !== QOR_ADDRESS_BYTES) return { valid: false };
    return { valid: true, address: text.toLowerCase() };
  } catch {
    return { valid: false };
  }
}

export function isQorAddress(input: string): boolean {
  return checkQorAddress(input).valid;
}

/** True when two addresses refer to the same account (bech32 is case-insensitive). */
export function sameAddress(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}
