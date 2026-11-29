/**
 * Canonical claim hashing shared by the browser and the server.
 * Uses only globalThis.crypto.subtle and TextEncoder: no Node-only imports.
 */

export const CLAIM_VERSION = "credora-claim-1";
export const CLAIM_CHAIN = "qorechain-diana";

export const CATEGORIES = ["work", "education", "event", "contribution", "skill"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  work: "Work experience",
  education: "Education",
  event: "Event",
  contribution: "Contribution",
  skill: "Skill",
};

export function isCategory(value: unknown): value is Category {
  return typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);
}

/** Lowercase 64-char hex: claim hashes and description hashes. */
export const HASH_PATTERN = /^[0-9a-f]{64}$/;

export function isClaimHash(value: unknown): value is string {
  return typeof value === "string" && HASH_PATTERN.test(value);
}

/** Lowercase hex SHA-256 of the UTF-8 bytes of `text`. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The claim fields that are hashed, in their normalised form. */
export type ClaimFields = {
  holder: string;
  issuer: string;
  category: Category;
  title: string;
  /** YYYY-MM-DD */
  startDate: string;
  /** YYYY-MM-DD, or null while ongoing */
  endDate: string | null;
  description: string;
};

/**
 * Normalisation applied identically on client and server before hashing and storing:
 * addresses trimmed and lowercased (bech32 is case-insensitive), title and description trimmed,
 * an empty end date becomes null.
 */
export function normalizeClaim(fields: ClaimFields): ClaimFields {
  const endDate = fields.endDate?.trim() ?? "";
  return {
    holder: fields.holder.trim().toLowerCase(),
    issuer: fields.issuer.trim().toLowerCase(),
    category: fields.category,
    title: fields.title.trim(),
    startDate: fields.startDate.trim(),
    endDate: endDate === "" ? null : endDate,
    description: fields.description.trim(),
  };
}

/** JSON with a fixed key order and no extra whitespace. Expects normalised fields. */
export function canonicalClaimString(fields: ClaimFields, descriptionHash: string): string {
  return JSON.stringify({
    v: CLAIM_VERSION,
    chain: CLAIM_CHAIN,
    holder: fields.holder,
    issuer: fields.issuer,
    category: fields.category,
    title: fields.title,
    start_date: fields.startDate,
    end_date: fields.endDate,
    description_hash: descriptionHash,
  });
}

export type ClaimDigest = {
  claim: ClaimFields;
  descriptionHash: string;
  canonical: string;
  claimHash: string;
};

/** Normalises the fields, then computes descriptionHash and claimHash. */
export async function digestClaim(fields: ClaimFields): Promise<ClaimDigest> {
  const claim = normalizeClaim(fields);
  const descriptionHash = await sha256Hex(claim.description);
  const canonical = canonicalClaimString(claim, descriptionHash);
  const claimHash = await sha256Hex(canonical);
  return { claim, descriptionHash, canonical, claimHash };
}

export const MEMO_PREFIX_CLAIM = "credora:v1:claim:";
export const MEMO_PREFIX_REJECT = "credora:v1:reject:";

export function claimMemo(claimHash: string): string {
  return `${MEMO_PREFIX_CLAIM}${claimHash}`;
}

export function rejectMemo(claimHash: string): string {
  return `${MEMO_PREFIX_REJECT}${claimHash}`;
}
