/** GET /api/stats   read-only counts for the homepage, straight from the database. */
import { query } from "./_lib/db.js";
import { json, route } from "./_lib/http.js";

type Counts = { claims: string; certificates: string; revoked: string };

export default route({
  async GET() {
    const [row] = await query<Counts>(
      `SELECT
         (SELECT count(*) FROM claims)::text                          AS claims,
         (SELECT count(*) FROM certificates)::text                    AS certificates,
         (SELECT count(*) FROM certificates WHERE revoked)::text      AS revoked`,
    );
    return json(
      {
        certificatesIssued: Number(row?.certificates ?? 0),
        certificatesRevoked: Number(row?.revoked ?? 0),
        claimsSubmitted: Number(row?.claims ?? 0),
      },
      200,
      { "cache-control": "public, max-age=5, s-maxage=10" },
    );
  },
});
