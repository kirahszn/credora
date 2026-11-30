/** POST /api/certificates/:certHash/revoke logic, with I/O injected for tests. */
import { isClaimHash, revokeMemo } from "../../src/lib/canonical.js";
import { normalizeTxHash, type Certificate } from "../../src/lib/claimRules.js";
import { HttpError } from "./http.js";
import type { VerifyMemoTxInput, VerifyMemoTxResult } from "./verifyTx.js";

export type RevokeDeps = {
  findCertificate: (certHash: string) => Promise<Certificate | null>;
  verifyMemoTx: (input: VerifyMemoTxInput) => Promise<VerifyMemoTxResult>;
  revoke: (certHash: string, txHash: string, revokedAt: string | null) => Promise<Certificate | null>;
};

export type RevokeResult = { status: number; body: { certificate: Certificate } };

export async function revokeCertificate(
  certHashParam: string,
  body: Record<string, unknown>,
  deps: RevokeDeps,
): Promise<RevokeResult> {
  const certHash = certHashParam.trim().toLowerCase();
  if (!isClaimHash(certHash)) throw new HttpError(400, "A certificate ID is 64 hexadecimal characters.");
  const txHash = normalizeTxHash(body.txHash);
  if (!txHash) throw new HttpError(400, "The transaction hash must be 64 hexadecimal characters.");

  const certificate = await deps.findCertificate(certHash);
  if (!certificate) throw new HttpError(404, "No certificate with this ID was found.");
  if (certificate.revoked) {
    // Same revoke tx again: an earlier save succeeded (idempotent retry).
    if (certificate.revokeTx === txHash) return { status: 200, body: { certificate } };
    throw new HttpError(409, "This certificate is already revoked.");
  }

  const verified = await deps.verifyMemoTx({
    txHash,
    expectedFrom: certificate.issuer,
    expectedTo: certificate.holder,
    expectedMemo: revokeMemo(certHash),
  });
  if (!verified.ok) throw new HttpError(422, verified.reason);

  const revoked = await deps.revoke(certHash, txHash, verified.blockTime ?? null);
  if (!revoked) {
    const now = await deps.findCertificate(certHash);
    if (now?.revoked && now.revokeTx === txHash) return { status: 200, body: { certificate: now } };
    throw new HttpError(409, "This certificate is already revoked.");
  }
  return { status: 200, body: { certificate: revoked } };
}
