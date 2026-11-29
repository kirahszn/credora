import { Link } from "react-router";

import { AddressChip } from "../components/AddressChip.js";
import { StatusPill } from "../components/StatusPill.js";
import { CATEGORY_LABELS } from "../lib/canonical.js";
import type { Claim } from "../lib/claimRules.js";
import { formatDateRange } from "../lib/format.js";

type ClaimListProps = {
  claims: Claim[];
  /** Where each title links to. */
  hrefFor: (claim: Claim) => string;
  /** Which counterparty to show next to each claim. */
  party: "issuer" | "holder";
};

export function ClaimList({ claims, hrefFor, party }: ClaimListProps): JSX.Element {
  return (
    <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
      {claims.map((claim) => (
        <li key={claim.claimHash} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <Link to={hrefFor(claim)} className="text-lg font-semibold">
              {claim.title}
            </Link>
            <p className="text-sm text-ink-muted">
              {CATEGORY_LABELS[claim.category]}, {formatDateRange(claim.startDate, claim.endDate)}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
              <span>{party === "issuer" ? "Issuer" : "Holder"}</span>
              <AddressChip address={party === "issuer" ? claim.issuer : claim.holder} />
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
            <StatusPill status={claim.status} />
            {claim.certHash && (
              <Link to={`/certificates/${claim.certHash}`} className="text-sm">
                View certificate
              </Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
