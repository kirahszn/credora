/**
 * Claim validation rules and API types shared by the browser and the server.
 * Pure: no DOM, no Node-only imports.
 */
import { isQorAddress, sameAddress } from "./address.js";
import { isCategory, type Category } from "./canonical.js";

export const TITLE_MIN = 3;
export const TITLE_MAX = 120;
export const DESCRIPTION_MIN = 20;
export const DESCRIPTION_MAX = 2000;

export const CLAIM_STATUSES = ["pending", "approved", "rejected", "revoked"] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

/** A claim as returned by the API. */
export type Claim = {
  claimHash: string;
  holder: string;
  issuer: string;
  category: Category;
  title: string;
  startDate: string;
  endDate: string | null;
  description: string;
  descriptionHash: string;
  status: ClaimStatus;
  submitTx: string;
  decisionTx: string | null;
  createdAt: string;
  decidedAt: string | null;
  /** The certificate issued for this claim, once approved. */
  certHash: string | null;
};

/** A certificate as returned by the API. `payload` is the exact canonical JSON that was hashed. */
export type Certificate = {
  certHash: string;
  claimHash: string;
  holder: string;
  issuer: string;
  payload: string;
  issuedAt: string;
  issueTx: string;
  issueHeight: string | null;
  issueBlockTime: string | null;
  issuerPqcPubkeySha256: string | null;
  revoked: boolean;
  revokeTx: string | null;
  revokedAt: string | null;
  createdAt: string;
};

/** Raw claim input, before validation. */
export type ClaimInput = {
  holder: string;
  issuer: string;
  category: string;
  title: string;
  startDate: string;
  endDate: string | null;
  description: string;
};

export type ClaimField = keyof ClaimInput;
export type ClaimFieldErrors = Partial<Record<ClaimField, string>>;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Cosmos tx hashes: 64 hex characters. Returns the uppercase form, or null. */
export function normalizeTxHash(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const hash = value.trim();
  return /^[0-9a-fA-F]{64}$/.test(hash) ? hash.toUpperCase() : null;
}

export function validateClaimInput(input: ClaimInput): ClaimFieldErrors {
  const errors: ClaimFieldErrors = {};

  const holder = input.holder.trim();
  if (!isQorAddress(holder)) errors.holder = "The holder address isn't a valid QoreChain address.";

  const title = input.title.trim();
  if (!title) errors.title = "Enter a title for the experience.";
  else if (title.length < TITLE_MIN) errors.title = `Use at least ${TITLE_MIN} characters for the title.`;
  else if (title.length > TITLE_MAX) errors.title = `Keep the title to ${TITLE_MAX} characters or fewer.`;

  if (!isCategory(input.category)) errors.category = "Choose a category.";

  const issuer = input.issuer.trim();
  if (!issuer) {
    errors.issuer = "Enter the QoreChain address of the person or organisation who can confirm this.";
  } else if (!isQorAddress(issuer)) {
    errors.issuer = "This isn't a valid QoreChain address. Check it starts with qor1 and was copied in full.";
  } else if (holder && sameAddress(issuer, holder)) {
    errors.issuer = "You can't be the issuer of your own claim.";
  }

  const start = input.startDate.trim();
  const end = input.endDate?.trim() ?? "";
  if (!start) errors.startDate = "Enter a start date.";
  else if (!isIsoDate(start)) errors.startDate = "Enter a valid start date.";
  if (end && !isIsoDate(end)) errors.endDate = "Enter a valid end date, or leave it empty.";
  // ISO YYYY-MM-DD strings compare correctly as text.
  else if (end && start && isIsoDate(start) && end < start) errors.endDate = "The end date can't be before the start date.";

  const description = input.description.trim();
  if (!description) {
    errors.description = "Describe what you did, so the issuer knows what they're confirming.";
  } else if (description.length < DESCRIPTION_MIN) {
    errors.description = `Write at least ${DESCRIPTION_MIN} characters (${description.length} so far).`;
  } else if (description.length > DESCRIPTION_MAX) {
    errors.description = `Keep it to ${DESCRIPTION_MAX} characters or fewer (${description.length} now).`;
  }

  return errors;
}
