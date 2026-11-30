import { useState } from "react";

import { AddressChip } from "../components/AddressChip.js";
import { ButtonLink } from "../components/Button.js";
import { StatusPill } from "../components/StatusPill.js";
import { CredentialCard } from "../features/CredentialCard.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { PageHeader, QuietEmpty, RecordTable, Tabs, type TabItem } from "../features/workspace.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { listCertificates, listClaims } from "../lib/api.js";
import { CATEGORY_LABELS } from "../lib/canonical.js";
import type { Claim, ClaimStatus } from "../lib/claimRules.js";
import { formatDate } from "../lib/format.js";
import { KeyNotice } from "../layout/KeyNotice.js";
import { RequireWallet } from "../layout/RequireWallet.js";
import { useWallet } from "../state/wallet.js";

function CredentialsSection({ address }: { address: string }): JSX.Element {
  const { data, error, loading, reload } = useAsync(() => listCertificates("holder", address), [address]);
  return (
    <section aria-labelledby="credentials-heading" className="flex flex-col gap-4">
      <h2 id="credentials-heading" className="text-lg font-semibold">
        Credentials
      </h2>
      {loading && !data ? (
        <Loading label="Loading your credentials" />
      ) : error ? (
        <LoadError message={error} onRetry={reload} />
      ) : !data || data.length === 0 ? (
        <QuietEmpty
          title="Your verified credentials will appear here"
          body="When an issuer approves one of your claims, its certificate shows up in this space."
          action={<ButtonLink to="/credentials/new" variant="secondary">New claim</ButtonLink>}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((c) => (
            <li key={c.certHash} className="flex">
              <div className="w-full">
                <CredentialCard certificate={c} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type ClaimTab = "all" | "pending" | "rejected" | "approved";
const TAB_STATUS: Record<Exclude<ClaimTab, "all">, ClaimStatus> = { pending: "pending", rejected: "rejected", approved: "approved" };

function ClaimsSection({ address }: { address: string }): JSX.Element {
  const { data, error, loading, reload } = useAsync(() => listClaims("holder", address), [address]);
  const [tab, setTab] = useState<ClaimTab>("all");

  const claims = data ?? [];
  const count = (s: ClaimStatus): number => claims.filter((c) => c.status === s).length;
  const tabs: TabItem<ClaimTab>[] = [
    { key: "all", label: "All", count: claims.length },
    { key: "pending", label: "Pending", count: count("pending") },
    { key: "rejected", label: "Rejected", count: count("rejected") },
    { key: "approved", label: "Issued", count: count("approved") },
  ];
  const shown = tab === "all" ? claims : claims.filter((c) => c.status === TAB_STATUS[tab]);

  return (
    <section aria-labelledby="claims-heading" className="flex flex-col gap-4">
      <h2 id="claims-heading" className="text-lg font-semibold">
        Claims
      </h2>
      {loading && !data ? (
        <Loading label="Loading your claims" />
      ) : error ? (
        <LoadError message={error} onRetry={reload} />
      ) : claims.length === 0 ? (
        <QuietEmpty
          title="No claims yet"
          body="Submit an experience and name who can confirm it. It appears here while it waits for review."
          action={<ButtonLink to="/credentials/new" variant="secondary">New claim</ButtonLink>}
        />
      ) : (
        <Tabs items={tabs} value={tab} onChange={setTab} label="Filter claims by status">
          {shown.length === 0 ? (
            <QuietEmpty title="Nothing here" body="No claims have this status." />
          ) : (
            <RecordTable<Claim>
              caption="Your claims"
              rows={shown}
              rowKey={(c) => c.claimHash}
              columns={[
                { key: "title", header: "Title", cell: (c) => <span className="font-medium break-words">{c.title}</span>, phoneLabel: false },
                { key: "issuer", header: "Issuer", cell: (c) => <AddressChip address={c.issuer} /> },
                { key: "category", header: "Category", cell: (c) => CATEGORY_LABELS[c.category] },
                { key: "submitted", header: "Submitted", cell: (c) => formatDate(c.createdAt), className: "whitespace-nowrap" },
                { key: "status", header: "Status", cell: (c) => <StatusPill status={c.status} /> },
              ]}
              action={(c) => ({ label: "View", to: `/claims/${c.claimHash}`, ariaLabel: `View ${c.title}` })}
            />
          )}
        </Tabs>
      )}
    </section>
  );
}

export function Credentials(): JSX.Element {
  useDocumentTitle("My credentials");
  const { address } = useWallet();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="My credentials"
        description="Credentials others have verified for you, and claims waiting for review."
        // One violet primary per view: while the connect panel shows, this action is secondary.
        actions={
          <ButtonLink to="/credentials/new" variant={address ? "primary" : "secondary"}>
            New claim
          </ButtonLink>
        }
      />
      <RequireWallet reason="Connect QoreX to see your credentials and the claims you've submitted.">
        <KeyNotice />
        {address && <CredentialsSection address={address} />}
        {address && <ClaimsSection address={address} />}
      </RequireWallet>
    </div>
  );
}
