import { useState } from "react";

import { EmptyState } from "../components/EmptyState.js";
import { ClaimList } from "../features/ClaimList.js";
import {
  applyFilter,
  countByFilter,
  FilterChips,
  PageHeader,
  StatSummary,
  type ClaimFilter,
} from "../features/Dashboard.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { listClaims } from "../lib/api.js";
import type { Claim } from "../lib/claimRules.js";
import { KeyNotice } from "../layout/KeyNotice.js";
import { RequireWallet } from "../layout/RequireWallet.js";
import { useWallet } from "../state/wallet.js";

/** Pending first; otherwise keep the API's newest-first order. */
function pendingFirst(claims: Claim[]): Claim[] {
  return [...claims].sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));
}

function IssuerClaims({ address }: { address: string }): JSX.Element {
  const { data, error, loading, reload } = useAsync(() => listClaims("issuer", address), [address]);
  const [filter, setFilter] = useState<ClaimFilter>("all");

  if (loading && !data) return <Loading label="Loading claims addressed to you" />;
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data || data.length === 0) {
    return (
      <EmptyState
        title="No claims are waiting for you"
        description="When someone names your address as the issuer of an experience, it appears here for you to review."
      />
    );
  }
  const counts = countByFilter(data);
  const shown = pendingFirst(applyFilter(data, filter));
  return (
    <div className="flex flex-col gap-4">
      <StatSummary counts={counts} />
      <FilterChips value={filter} counts={counts} onChange={setFilter} label="Filter claims by status" />
      {shown.length === 0 ? (
        <p className="text-secondary">No claims match this filter.</p>
      ) : (
        <ClaimList
          claims={shown}
          party="holder"
          hrefFor={(c) => `/inbox/${c.claimHash}`}
          actionFor={(c) =>
            c.status === "pending"
              ? { label: "Review", to: `/inbox/${c.claimHash}`, primary: true }
              : c.certHash
                ? { label: "View", to: `/certificates/${c.certHash}` }
                : { label: "View", to: `/inbox/${c.claimHash}` }
          }
        />
      )}
    </div>
  );
}

export function Inbox(): JSX.Element {
  useDocumentTitle("Issuer inbox");
  const { address } = useWallet();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <PageHeader
        title="Issuer inbox"
        description="Experiences that name your address as the one who can confirm them. Review, then approve or reject."
      />
      <RequireWallet reason="Connect QoreX to see experiences that name your address as the issuer.">
        <KeyNotice />
        {address && <IssuerClaims address={address} />}
      </RequireWallet>
    </div>
  );
}
