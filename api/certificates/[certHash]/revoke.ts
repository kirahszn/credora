/** POST /api/certificates/:certHash/revoke  { txHash }   the issuer revokes a certificate */
import { findCertificate, revokeCertificateRow, uniqueViolation } from "../../_lib/db.js";
import { apiPath, HttpError, json, readJsonObject, route } from "../../_lib/http.js";
import { revokeCertificate } from "../../_lib/revokeCertificate.js";
import { verifyMemoTx } from "../../_lib/verifyTx.js";

export default route({
  async POST(request) {
    const body = await readJsonObject(request);
    try {
      const result = await revokeCertificate(apiPath(request)[1] ?? "", body, {
        findCertificate,
        verifyMemoTx: (input) => verifyMemoTx(input),
        revoke: revokeCertificateRow,
      });
      return json(result.body, result.status);
    } catch (error) {
      if (uniqueViolation(error)) throw new HttpError(409, "This transaction has already been used for another revocation.");
      throw error;
    }
  },
});
