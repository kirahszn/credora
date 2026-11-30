import { useState } from "react";

import { ButtonLink } from "../components/Button.js";
import { EmptyState } from "../components/EmptyState.js";
import { CertificateList } from "../features/CertificateList.js";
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
import { listCertificates, listClaims } from "../lib/api.js";
import { KeyNotice } from "../layout/KeyNotice.js";
import { RequireWallet } from "../layout/RequireWallet.js";
import { useWallet } from "../state/wallet.js";

/** Certificates held by this address; shown only when there is at least one. */
function HolderCertificates({ address }: { address: string }): JSX.Element | null {
  const { data, error, loading, reload } = useAsync(() => listCertificates("holder", address), [address]);

  if (loading && !data) return <Loading label="Loading your certificates" />;
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data || data.length === 0) return null;
  return (
    <section aria-labelledby="certificates-heading" className="flex flex-col gap-3">
      <h2 id="certificates-heading" className="text-xl font-semibold">
        Certificates
      </h2>
      <CertificateList certificates={data} />
    </section>
  );
}

function HolderClaims({ address }: { address: string }): JSX.Element {
  const { data, error, loading, reload } = useAsync(() => listClaims("holder", address), [address]);
  const [filter, setFilter] = useState<ClaimFilter>("all");

  if (loading && !data) return <Loading label="Loading your claims" />;
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data || data.length === 0) {
    return (
      <EmptyState
        title="You haven't submitted any experiences yet"
        description="When you submit an experience and the issuer approves it, your certificate appears here."
        action={<ButtonLink to="/credentials/new">Submit an experience</ButtonLink>}
      />
    );
  }
  const counts = countByFilter(data);
  const shown = applyFilter(data, filter);
  return (
    <section aria-labelledby="claims-heading" className="flex flex-col gap-4">
      <h2 id="claims-heading" className="text-xl font-semibold">
        Claims
      </h2>
      <StatSummary counts={counts} />
      <FilterChips value={filter} counts={counts} onChange={setFilter} label="Filter claims by status" />
      {shown.length === 0 ? (
        <p className="text-secondary">No claims match this filter.</p>
      ) : (
        <ClaimList
          claims={shown}
          party="issuer"
          hrefFor={(c) => `/claims/${c.claimHash}`}
          actionFor={(c) =>
            c.status === "approved" && c.certHash
              ? { label: "Share", to: `/certificates/${c.certHash}#share`, primary: true }
              : { label: "View", to: `/claims/${c.claimHash}` }
          }
        />
      )}
    </section>
  );
}

export function Credentials(): JSX.Element {
  useDocumentTitle("My credentials");
  const { address } = useWallet();
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <PageHeader
        title="My credentials"
        description="Experiences you've submitted, and the certificates issuers have signed for you."
        // One violet primary per view: while the connect panel shows, this action is secondary.
        action={
          <ButtonLink to="/credentials/new" variant={address ? "primary" : "secondary"}>
            Submit an experience
          </ButtonLink>
        }
      />
      <RequireWallet reason="Connect QoreX to see the experiences you've submitted and the certificates you hold.">
        <KeyNotice />
        {address && <HolderCertificates address={address} />}
        {address && <HolderClaims address={address} />}
      </RequireWallet>
    </div>
  );
}
