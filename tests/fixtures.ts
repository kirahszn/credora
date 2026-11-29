import { bech32 } from "@scure/base";

/** A valid qor address built from a repeated byte (deterministic test data). */
export function qorAddress(fill: number): string {
  return bech32.encode("qor", bech32.toWords(new Uint8Array(20).fill(fill)));
}

/** Base64 that decodes to exactly `bytes` bytes. */
export function base64OfLength(bytes: number): string {
  const full = Math.floor(bytes / 3);
  const rest = bytes % 3;
  return "A".repeat(full * 4) + (rest === 1 ? "AA==" : rest === 2 ? "AAA=" : "");
}
