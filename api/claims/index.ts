/**
 * GET  /api/claims?holder=qor1…  or  ?issuer=qor1…   list, newest first
 * POST /api/claims                                   create, authenticated by a hybrid-signed tx
 */
import { checkQorAddress } from "../../src/lib/address.js";
import { claimMemo, digestClaim, isCategory } from "../../src/lib/canonical.js";
import { normalizeTxHash, validateClaimInput, type ClaimInput } from "../../src/lib/claimRules.js";
import { CLAIM_COLUMNS, findClaim, query, toClaim, uniqueViolation, type ClaimRow } from "../_lib/db.js";
import { HttpError, json, readJsonObject, route } from "../_lib/http.js";
import { verifyMemoTx } from "../_lib/verifyTx.js";

async function listClaims(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const holder = params.get("holder");
  const issuer = params.get("issuer");
  if ((holder === null) === (issuer === null)) {
    throw new HttpError(400, "Pass exactly one of ?holder= or ?issuer= with a QoreChain address.");
  }
  const check = checkQorAddress(holder ?? issuer ?? "");
  if (!check.valid) throw new HttpError(400, "That isn't a valid QoreChain address.");

  const column = holder !== null ? "holder" : "issuer";
  const rows = await query<ClaimRow>(
    `SELECT ${CLAIM_COLUMNS} FROM claims WHERE ${column} = $1 ORDER BY created_at DESC LIMIT 200`,
    [check.address],
  );
  return json({ claims: rows.map(toClaim) });
}

function str(value: unknown, field: string): string {
  if (typeof value !== "string") throw new HttpError(400, `"${field}" must be a string.`);
  return value;
}

async function createClaim(request: Request): Promise<Response> {
  const body = await readJsonObject(request);
  const input: ClaimInput = {
    holder: str(body.holder, "holder"),
    issuer: str(body.issuer, "issuer"),
    category: str(body.category, "category"),
    title: str(body.title, "title"),
    startDate: str(body.startDate, "startDate"),
    endDate: body.endDate === null || body.endDate === undefined ? null : str(body.endDate, "endDate"),
    description: str(body.description, "description"),
  };

  const errors = validateClaimInput(input);
  const firstError = Object.values(errors)[0];
  if (firstError) return json({ error: firstError, fields: errors }, 400);
  if (!isCategory(input.category)) throw new HttpError(400, "Choose a category.");

  const txHash = normalizeTxHash(body.txHash);
  if (!txHash) throw new HttpError(400, "The transaction hash must be 64 hexadecimal characters.");

  // Never trust a client-sent hash: recompute it from the normalised fields.
  const { claim, claimHash, descriptionHash } = await digestClaim({ ...input, category: input.category });

  const existing = await query<{ claim_hash: string; submit_tx: string }>(
    "SELECT claim_hash, submit_tx FROM claims WHERE claim_hash = $1 OR submit_tx = $2",
    [claimHash, txHash],
  );
  for (const row of existing) {
    if (row.claim_hash === claimHash && row.submit_tx === txHash) {
      // Same claim, same tx: an earlier save succeeded. Return it (idempotent retry).
      return json({ claim: await findClaim(claimHash) }, 200);
    }
  }
  if (existing.some((r) => r.claim_hash === claimHash)) {
    throw new HttpError(409, "This claim has already been submitted.");
  }
  if (existing.length > 0) throw new HttpError(409, "This transaction has already been used for another claim.");

  const verified = await verifyMemoTx({
    txHash,
    expectedFrom: claim.holder,
    expectedTo: claim.issuer,
    expectedMemo: claimMemo(claimHash),
  });
  if (!verified.ok) throw new HttpError(422, verified.reason);

  try {
    const rows = await query<ClaimRow>(
      `INSERT INTO claims
         (claim_hash, holder, issuer, category, title, start_date, end_date, description, description_hash, submit_tx)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING ${CLAIM_COLUMNS}`,
      [
        claimHash,
        claim.holder,
        claim.issuer,
        claim.category,
        claim.title,
        claim.startDate,
        claim.endDate,
        claim.description,
        descriptionHash,
        txHash,
      ],
    );
    return json({ claim: toClaim(rows[0] as ClaimRow) }, 201);
  } catch (error) {
    const unique = uniqueViolation(error);
    if (!unique) throw error;
    throw new HttpError(
      409,
      unique.constraint.includes("submit_tx")
        ? "This transaction has already been used for another claim."
        : "This claim has already been submitted.",
    );
  }
}

export default route({ GET: listClaims, POST: createClaim });
