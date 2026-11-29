/** GET /api/claims/:hash   one claim, or 404 */
import { isClaimHash } from "../../src/lib/canonical.js";
import { findClaim } from "../_lib/db.js";
import { apiPath, HttpError, json, route } from "../_lib/http.js";

export function claimHashFromPath(request: Request): string {
  const hash = (apiPath(request)[1] ?? "").toLowerCase();
  if (!isClaimHash(hash)) throw new HttpError(400, "A claim ID is 64 hexadecimal characters.");
  return hash;
}

export default route({
  async GET(request) {
    const claim = await findClaim(claimHashFromPath(request));
    if (!claim) throw new HttpError(404, "No claim with this ID was found.");
    return json({ claim });
  },
});
