/** GET /api/certificates/:certHash   public: the certificate, its exact payload, and the claim's description */
import { isClaimHash } from "../../src/lib/canonical.js";
import { findCertificate, query } from "../_lib/db.js";
import { apiPath, HttpError, json, route } from "../_lib/http.js";

export default route({
  async GET(request) {
    const certHash = (apiPath(request)[1] ?? "").toLowerCase();
    // Same shape as a claim hash: 64 lowercase hex characters.
    if (!isClaimHash(certHash)) throw new HttpError(400, "A certificate ID is 64 hexadecimal characters.");

    const certificate = await findCertificate(certHash);
    if (!certificate) throw new HttpError(404, "No certificate with this ID was found.");

    const [claim] = await query<{ description: string }>("SELECT description FROM claims WHERE claim_hash = $1", [
      certificate.claimHash,
    ]);
    return json({ certificate, description: claim?.description ?? null });
  },
});
