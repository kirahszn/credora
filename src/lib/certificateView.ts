/** Reading a certificate's stored canonical payload for display. */
import { CATEGORY_LABELS, isCategory, type CertificatePayload } from "./canonical.js";
import type { Certificate } from "./claimRules.js";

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
