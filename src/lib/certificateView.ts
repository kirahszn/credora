/** Presentation helpers for certificates: reading stored payloads and wording results. */
import type { CertificateWithDescription } from "./api.js";
import { CATEGORY_LABELS, isCategory, type CertificatePayload } from "./canonical.js";
import type { Certificate } from "./claimRules.js";
import { formatDate } from "./format.js";
import type { CertificateRecord, CheckKey, VerifyCheck } from "./verify.js";

/** Parses the exact payload JSON; null if it's unreadable (shown as an error, never guessed). */
export function parsePayload(certificate: Certificate): CertificatePayload | null {
  try {
    const value = JSON.parse(certificate.payload) as Partial<CertificatePayload>;
    if (typeof value.title !== "string" || !isCategory(value.category) || typeof value.start_date !== "string") {
      return null;
    }
    return value as CertificatePayload;
  } catch {
    return null;
  }
}

export function categoryLabel(payload: CertificatePayload): string {
  return CATEGORY_LABELS[payload.category];
}

/**
 * The record the verifier checks, built from Credora's API response. The payload is taken as
 * stored (even if unreadable) so the verifier, not this function, decides whether it checks out.
 */
export function recordFromApi(api: CertificateWithDescription): CertificateRecord {
  const c = api.certificate;
  let payload: unknown = null;
  try {
    payload = JSON.parse(c.payload);
  } catch {
    // Check 2 reports an unreadable payload.
  }
  return {
    source: "api",
    certId: c.certHash,
    payload: payload as CertificatePayload,
    description: api.description,
    issueTx: c.issueTx,
    issuerPqcPubkeySha256: c.issuerPqcPubkeySha256,
    apiRevocation: { revoked: c.revoked, revokeTx: c.revokeTx, revokedAt: c.revokedAt },
  };
}

/** One plain sentence per failed check, for the "doesn't check out" band. */
const FAILED_IN_PLAIN_WORDS: Record<CheckKey, string> = {
  found: "We couldn't find its issue record on QoreChain.",
  unchanged: "Its contents don't match what the issuer signed.",
  pqc: "QoreChain didn't verify its post-quantum signature.",
  signer: "It wasn't signed by the issuer's registered key.",
  revocation: "It has been revoked.",
};

export function failedInPlainWords(checks: VerifyCheck[]): string {
  return checks
    .filter((c) => c.status === "fail" && c.key !== "revocation")
    .map((c) => FAILED_IN_PLAIN_WORDS[c.key])
    .join(" ");
}

/** "29 November 2026", or null when the timestamp is missing or unreadable. */
export function dateOrNull(iso: string | null | undefined): string | null {
  if (!iso || Number.isNaN(Date.parse(iso))) return null;
  return formatDate(iso);
}
