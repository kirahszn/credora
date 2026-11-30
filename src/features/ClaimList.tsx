import { Link } from "react-router";

import { AddressChip } from "../components/AddressChip.js";
import { buttonClasses } from "../components/Button.js";
import { StatusPill } from "../components/StatusPill.js";
import { CATEGORY_LABELS } from "../lib/canonical.js";
import type { Claim } from "../lib/claimRules.js";
import { formatDateRange } from "../lib/format.js";

export type RowAction = { label: string; to: string; primary?: boolean };

type ClaimListProps = {
  claims: Claim[];
  /** Where each title links to. */
  hrefFor: (claim: Claim) => string;
  /** Which counterparty to show next to each claim. */
  party: "issuer" | "holder";
  /** The row's main action (View / Review / Share). */
  actionFor: (claim: Claim) => RowAction;
};

export function ClaimList({ claims, hrefFor, party, actionFor }: ClaimListProps): JSX.Element {
  return (
    <ul className="flex flex-col gap-3">
      {claims.map((claim) => {
        const action = actionFor(claim);
        return (
          <li
            key={claim.claimHash}
            className="flex flex-col gap-4 rounded-panel border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
          >
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link to={hrefFor(claim)} className="min-w-0 text-lg font-semibold text-ink break-words hover:text-intaglio">
                  {claim.title}
                </Link>
                <StatusPill status={claim.status} />
              </div>
              <p className="text-sm text-ink-muted">
                {CATEGORY_LABELS[claim.category]}, {formatDateRange(claim.startDate, claim.endDate)}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                <span>{party === "issuer" ? "Issuer" : "Holder"}</span>
                <AddressChip address={party === "issuer" ? claim.issuer : claim.holder} />
              </div>
            </div>
            <Link
              to={action.to}
              className={buttonClasses(action.primary ? "primary" : "secondary", "w-full shrink-0 sm:w-auto")}
              aria-label={`${action.label}: ${claim.title}`}
            >
              {action.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
