/** The issuer's registered ML-DSA-87 public key, as recorded by QoreChain's PQC module. */
import { createHash } from "node:crypto";

import { QORE_REST_URL } from "./verifyTx.js";

export type PqcKeyHashResult = { ok: true; sha256: string; bytes: number } | { ok: false; reason: string };

/** Decodes a key string QoreChain returns (base64 today; hex accepted too) to bytes. */
export function decodeKey(value: string): Buffer | null {
  const text = value.trim();
  if (!text) return null;
  if (/^(?:[0-9a-fA-F]{2})+$/.test(text)) return Buffer.from(text, "hex");
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(text) && text.length % 4 === 0) return Buffer.from(text, "base64");
  return null;
}

type PqcAccountResponse = { found?: boolean; account?: Record<string, unknown> | null };

/**
 * Fetches /qorechain/pqc/v1/account/{address}, requires found:true, and returns the SHA-256 (hex)
 * of the registered public key bytes. Uses `public_key`; falls back to the longest key-like string.
 */
export async function fetchPqcKeyHash(
  address: string,
  options: { fetchImpl?: typeof fetch; restUrl?: string } = {},
): Promise<PqcKeyHashResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const restUrl = options.restUrl ?? QORE_REST_URL;
  let body: PqcAccountResponse;
  try {
    const res = await fetchImpl(`${restUrl}/qorechain/pqc/v1/account/${encodeURIComponent(address)}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { ok: false, reason: `QoreChain couldn't return the issuer's key (HTTP ${res.status}).` };
    body = (await res.json()) as PqcAccountResponse;
  } catch {
    return { ok: false, reason: "QoreChain couldn't be reached to read the issuer's post-quantum key." };
  }

  if (!body.found || !body.account) {
    return { ok: false, reason: "The issuer has no post-quantum key registered on QoreChain." };
  }
  const account = body.account;
  const candidate =
    typeof account["public_key"] === "string"
      ? (account["public_key"] as string)
      : Object.values(account)
          .filter((v): v is string => typeof v === "string")
          .sort((a, b) => b.length - a.length)[0] ?? "";
  const bytes = decodeKey(candidate);
  if (!bytes || bytes.length === 0) {
    return { ok: false, reason: "The issuer's registered post-quantum key couldn't be read." };
  }
  return { ok: true, sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length };
}
