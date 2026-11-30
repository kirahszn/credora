import { useState } from "react";

import { AddressChip } from "../components/AddressChip.js";
import { StatusPill } from "../components/StatusPill.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { PageHeader, QuietEmpty, RecordTable, Tabs, type TabItem } from "../features/workspace.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { listCertificates, listClaims } from "../lib/api.js";
import { CATEGORY_LABELS } from "../lib/canonical.js";
import type { Certificate, Claim } from "../lib/claimRules.js";
import { formatDate } from "../lib/format.js";
import { KeyNotice } from "../layout/KeyNotice.js";
import { RequireWallet } from "../layout/RequireWallet.js";
import { useWallet } from "../state/wallet.js";

type InboxTab = "review" | "issued" | "rejected" | "revoked";

/** One inbox row: a claim, plus its certificate when one was issued. */
type Row = { claim: Claim; certificate: Certificate | null };

const EMPTY: Record<InboxTab, { title: string; body: string }> = {
  review: { title: "Nothing to review right now", body: "When someone names your address as the issuer of a claim, it appears here." },
  issued: { title: "No certificates issued yet", body: "Certificates you approve and sign show up here." },
  rejected: { title: "No rejected claims", body: "Claims you reject are listed here with their transaction." },
  revoked: { title: "No revoked certificates", body: "Certificates you revoke stay on record and are listed here." },
};

async function loadInbox(issuer: string): Promise<Row[]> {
  // Issued and revoked rows come from the issuer's certificates, joined with their claims.
  const [claims, certificates] = await Promise.all([listClaims("issuer", issuer), listCertificates("issuer", issuer)]);
  const byClaim = new Map(certificates.map((c) => [c.claimHash, c]));
  return claims.map((claim) => ({ claim, certificate: byClaim.get(claim.claimHash) ?? null }));
}

function tabOf(row: Row): InboxTab {
  if (row.certificate) return row.certificate.revoked ? "revoked" : "issued";
  if (row.claim.status === "pending") return "review";
  if (row.claim.status === "rejected") return "rejected";
  return row.claim.status === "revoked" ? "revoked" : "issued";
}

function IssuerInbox({ address }: { address: string }): JSX.Element {
  const { data, error, loading, reload } = useAsync(() => loadInbox(address), [address]);
  const [tab, setTab] = useState<InboxTab>("review");

  if (loading && !data) return <Loading label="Loading claims addressed to you" />;
  if (error) return <LoadError message={error} onRetry={reload} />;

  const rows = data ?? [];
  const count = (t: InboxTab): number => rows.filter((r) => tabOf(r) === t).length;
  const tabs: TabItem<InboxTab>[] = [
    { key: "review", label: "Needs review", count: count("review") },
    { key: "issued", label: "Issued", count: count("issued") },
    { key: "rejected", label: "Rejected", count: count("rejected") },
    { key: "revoked", label: "Revoked", count: count("revoked") },
  ];
  const shown = rows.filter((r) => tabOf(r) === tab);

  return (
    <Tabs items={tabs} value={tab} onChange={setTab} label="Claims by status">
      {shown.length === 0 ? (
        <QuietEmpty title={EMPTY[tab].title} body={EMPTY[tab].body} />
      ) : (
        <RecordTable<Row>
          caption="Claims addressed to you"
          rows={shown}
          rowKey={(r) => r.claim.claimHash}
          columns={[
            { key: "claimant", header: "Claimant", cell: (r) => <AddressChip address={r.claim.holder} /> },
            { key: "title", header: "Title", cell: (r) => <span className="font-medium break-words">{r.claim.title}</span>, phoneLabel: false },
            { key: "category", header: "Category", cell: (r) => CATEGORY_LABELS[r.claim.category] },
            { key: "submitted", header: "Submitted", cell: (r) => formatDate(r.claim.createdAt), className: "whitespace-nowrap" },
            {
              key: "status",
              header: "Status",
              cell: (r) => <StatusPill status={r.certificate?.revoked ? "revoked" : r.claim.status} />,
            },
          ]}
          action={(r) =>
            r.claim.status === "pending"
              ? { label: "Review", to: `/inbox/${r.claim.claimHash}`, primary: true, ariaLabel: `Review ${r.claim.title}` }
              : r.certificate
                ? { label: "View", to: `/certificates/${r.certificate.certHash}`, ariaLabel: `View certificate for ${r.claim.title}` }
                : { label: "View", to: `/inbox/${r.claim.claimHash}`, ariaLabel: `View ${r.claim.title}` }
          }
        />
      )}
    </Tabs>
  );
}

export function Inbox(): JSX.Element {
  useDocumentTitle("Inbox");
  const { address } = useWallet();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Inbox" description="Claims addressed to you. Review them and sign the ones you can vouch for." />
      <RequireWallet reason="Connect QoreX to see claims that name your address as the issuer.">
        <KeyNotice />
        {address && <IssuerInbox address={address} />}
      </RequireWallet>
    </div>
  );
}
