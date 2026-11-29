/** POST /api/claims/:hash/reject  { txHash }   issuer rejects a pending claim */
import { isClaimHash, rejectMemo } from "../../../src/lib/canonical.js";
import { normalizeTxHash } from "../../../src/lib/claimRules.js";
import { CLAIM_COLUMNS, findClaim, query, toClaim, uniqueViolation, type ClaimRow } from "../../_lib/db.js";
import { apiPath, HttpError, json, readJsonObject, route } from "../../_lib/http.js";
import { verifyMemoTx } from "../../_lib/verifyTx.js";

export default route({
  async POST(request) {
    const hash = (apiPath(request)[1] ?? "").toLowerCase();
    if (!isClaimHash(hash)) throw new HttpError(400, "A claim ID is 64 hexadecimal characters.");

    const body = await readJsonObject(request);
    const txHash = normalizeTxHash(body.txHash);
    if (!txHash) throw new HttpError(400, "The transaction hash must be 64 hexadecimal characters.");

    const claim = await findClaim(hash);
    if (!claim) throw new HttpError(404, "No claim with this ID was found.");
    if (claim.status !== "pending") {
      // Same decision tx already recorded: an earlier save succeeded (idempotent retry).
      if (claim.status === "rejected" && claim.decisionTx === txHash) return json({ claim });
      throw new HttpError(409, `This claim isn't pending any more. It's ${claim.status}.`);
    }

    const verified = await verifyMemoTx({
      txHash,
      expectedFrom: claim.issuer,
      expectedTo: claim.holder,
      expectedMemo: rejectMemo(hash),
    });
    if (!verified.ok) throw new HttpError(422, verified.reason);

    try {
      const rows = await query<ClaimRow>(
        `UPDATE claims
            SET status = 'rejected', decision_tx = $2, decided_at = now()
          WHERE claim_hash = $1 AND status = 'pending'
          RETURNING ${CLAIM_COLUMNS}`,
        [hash, txHash],
      );
      if (!rows[0]) throw new HttpError(409, "This claim isn't pending any more.");
      return json({ claim: toClaim(rows[0]) });
    } catch (error) {
      if (uniqueViolation(error)) throw new HttpError(409, "This transaction has already been used for another decision.");
      throw error;
    }
  },
});
