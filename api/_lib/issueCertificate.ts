/**
 * POST /api/certificates logic, with its I/O injected so it can be tested without a DB or network.
 * The claim always comes from the database; the client only supplies claimHash, issuedAt and txHash.
 */
import { digestCertificate, isClaimHash, isIssuedAt, issueMemo } from "../../src/lib/canonical.js";
import { normalizeTxHash, type Certificate, type Claim } from "../../src/lib/claimRules.js";
import type { ApproveAndIssueRow } from "./db.js";
import { HttpError } from "./http.js";
import type { PqcKeyHashResult } from "./pqc.js";
import type { VerifyMemoTxInput, VerifyMemoTxResult } from "./verifyTx.js";

export const ISSUE_WINDOW_MS = 10 * 60 * 1000;

export type IssueDeps = {
  findClaim: (claimHash: string) => Promise<Claim | null>;
  findCertificateByClaim: (claimHash: string) => Promise<Certificate | null>;
  verifyMemoTx: (input: VerifyMemoTxInput) => Promise<VerifyMemoTxResult>;
  issuerKeyHash: (address: string) => Promise<PqcKeyHashResult>;
  approveAndInsert: (row: ApproveAndIssueRow) => Promise<Certificate | null>;
};

export type IssueResult = { status: number; body: { certificate: Certificate; claim: Claim } };

/** |issuedAt − blockTime| ≤ 10 minutes. */
export function checkIssueTime(issuedAt: string, blockTime: string | undefined): string | null {
  if (!blockTime) return "QoreChain didn't return the block time for this transaction.";
  const block = Date.parse(blockTime);
  if (Number.isNaN(block)) return "QoreChain returned an unreadable block time.";
  if (Math.abs(Date.parse(issuedAt) - block) > ISSUE_WINDOW_MS) {
    return "The certificate's issue time is more than 10 minutes away from the block time of its transaction.";
  }
  return null;
}

export async function issueCertificate(body: Record<string, unknown>, deps: IssueDeps): Promise<IssueResult> {
  const claimHash = typeof body.claimHash === "string" ? body.claimHash.trim().toLowerCase() : "";
  if (!isClaimHash(claimHash)) throw new HttpError(400, "A claim ID is 64 hexadecimal characters.");
  const issuedAt = body.issuedAt;
  if (!isIssuedAt(issuedAt)) {
    throw new HttpError(400, 'issuedAt must be a whole-second UTC time like "2026-11-29T12:00:00Z".');
  }
  const txHash = normalizeTxHash(body.txHash);
  if (!txHash) throw new HttpError(400, "The transaction hash must be 64 hexadecimal characters.");

  const claim = await deps.findClaim(claimHash);
  if (!claim) throw new HttpError(404, "No claim with this ID was found.");

  // Idempotent: the same claim and the same tx again returns what was already recorded.
  const existing = await deps.findCertificateByClaim(claimHash);
  if (existing) {
    if (existing.issueTx === txHash) return { status: 200, body: { certificate: existing, claim } };
    throw new HttpError(409, "This claim was already decided.");
  }
  if (claim.status !== "pending") throw new HttpError(409, "This claim was already decided.");

  // Never trust a client hash: rebuild the payload from the stored claim.
  const { canonical, certHash } = await digestCertificate(claim, issuedAt);

  const verified = await deps.verifyMemoTx({
    txHash,
    expectedFrom: claim.issuer,
    expectedTo: claim.holder,
    expectedMemo: issueMemo(certHash),
  });
  if (!verified.ok) throw new HttpError(422, verified.reason);

  const timeProblem = checkIssueTime(issuedAt, verified.blockTime);
  if (timeProblem) throw new HttpError(422, timeProblem);

  const key = await deps.issuerKeyHash(claim.issuer);
  if (!key.ok) throw new HttpError(422, key.reason);

  const certificate = await deps.approveAndInsert({
    certHash,
    claimHash,
    holder: claim.holder,
    issuer: claim.issuer,
    payload: canonical,
    issuedAt,
    txHash,
    height: verified.height || null,
    blockTime: verified.blockTime ?? null,
    issuerPqcPubkeySha256: key.sha256,
  });
  if (!certificate) throw new HttpError(409, "This claim was already decided.");

  const updated = (await deps.findClaim(claimHash)) ?? { ...claim, status: "approved", certHash };
  return { status: 201, body: { certificate, claim: updated } };
}
