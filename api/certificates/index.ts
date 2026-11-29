/**
 * GET  /api/certificates?holder=qor1…  or  ?issuer=qor1…   list, newest first
 * POST /api/certificates  { claimHash, issuedAt, txHash }    issuer approves a claim and issues its certificate
 */
import { checkQorAddress } from "../../src/lib/address.js";
import {
  approveAndInsertCertificate,
  CERT_COLUMNS,
  findCertificateByClaim,
  findClaim,
  query,
  toCertificate,
  uniqueViolation,
  type CertificateRow,
} from "../_lib/db.js";
import { HttpError, json, readJsonObject, route } from "../_lib/http.js";
import { issueCertificate } from "../_lib/issueCertificate.js";
import { fetchPqcKeyHash } from "../_lib/pqc.js";
import { verifyMemoTx } from "../_lib/verifyTx.js";

async function listCertificates(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const holder = params.get("holder");
  const issuer = params.get("issuer");
  if ((holder === null) === (issuer === null)) {
    throw new HttpError(400, "Pass exactly one of ?holder= or ?issuer= with a QoreChain address.");
  }
  const check = checkQorAddress(holder ?? issuer ?? "");
  if (!check.valid) throw new HttpError(400, "That isn't a valid QoreChain address.");

  const column = holder !== null ? "holder" : "issuer";
  const rows = await query<CertificateRow>(
    `SELECT ${CERT_COLUMNS} FROM certificates WHERE ${column} = $1 ORDER BY created_at DESC LIMIT 200`,
    [check.address],
  );
  return json({ certificates: rows.map(toCertificate) });
}

async function createCertificate(request: Request): Promise<Response> {
  const body = await readJsonObject(request);
  try {
    const result = await issueCertificate(body, {
      findClaim,
      findCertificateByClaim,
      verifyMemoTx: (input) => verifyMemoTx(input),
      issuerKeyHash: (address) => fetchPqcKeyHash(address),
      approveAndInsert: approveAndInsertCertificate,
    });
    return json(result.body, result.status);
  } catch (error) {
    if (uniqueViolation(error)) throw new HttpError(409, "This transaction has already been used for another decision.");
    throw error;
  }
}

export default route({ GET: listCertificates, POST: createCertificate });
