import type { ReactNode } from "react";

import { AddressChip } from "../components/AddressChip.js";
import { HashText } from "../components/HashText.js";
import { Panel } from "../components/Panel.js";
import { StatusPill } from "../components/StatusPill.js";
import { CATEGORY_LABELS } from "../lib/canonical.js";
import type { Claim } from "../lib/claimRules.js";
import { formatDate, formatDateRange } from "../lib/format.js";
import { EXPLORER_URL } from "../lib/qorechain.js";

function Row({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[11rem_1fr] sm:gap-4">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function TxRow({ label, hash }: { label: string; hash: string }): JSX.Element {
  return (
    <Row label={label}>
      <HashText value={hash} className="text-sm" />
      <p className="mt-1 text-sm text-ink-muted">
        Check it yourself: search for this hash on{" "}
        <a href={EXPLORER_URL} target="_blank" rel="noreferrer">
          explore.qore.network
        </a>{" "}
        (testnet).
      </p>
    </Row>
  );
}

/** Full details of a claim, with its on-chain transactions. */
export function ClaimDetailsView({ claim }: { claim: Claim }): JSX.Element {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div>
          <StatusPill status={claim.status} />
        </div>
        <h1 className="text-3xl font-semibold">{claim.title}</h1>
        <p className="text-ink-muted">
          {CATEGORY_LABELS[claim.category]}, {formatDateRange(claim.startDate, claim.endDate)}
        </p>
      </div>

      <Panel>
        <dl className="divide-y divide-line">
          <Row label="Holder">
            <AddressChip address={claim.holder} />
          </Row>
          <Row label="Issuer">
            <AddressChip address={claim.issuer} />
          </Row>
          <Row label="Description">
            <p className="whitespace-pre-wrap">{claim.description}</p>
          </Row>
          <Row label="Submitted">{formatDate(claim.createdAt)}</Row>
          {claim.decidedAt && <Row label="Decided">{formatDate(claim.decidedAt)}</Row>}
          <Row label="Claim ID">
            <HashText value={claim.claimHash} className="text-sm" />
          </Row>
          <TxRow label="Submit transaction" hash={claim.submitTx} />
          {claim.decisionTx && <TxRow label="Decision transaction" hash={claim.decisionTx} />}
        </dl>
      </Panel>
    </div>
  );
}
