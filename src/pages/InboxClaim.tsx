import { useState } from "react";
import { useParams } from "react-router";

import { AddressChip } from "../components/AddressChip.js";
import { Button, ButtonLink } from "../components/Button.js";
import { CertificateDocument } from "../components/CertificateDocument.js";
import { HashText } from "../components/HashText.js";
import { CheckIcon, CrossIcon } from "../components/Icons.js";
import { Panel } from "../components/Panel.js";
import { StatusPill } from "../components/StatusPill.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { TxPanel } from "../features/TxPanel.js";
import { useMemoTxFlow } from "../features/useMemoTxFlow.js";
import { DefRow, PageHeader } from "../features/workspace.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { getClaim, issueCertificate, rejectClaim } from "../lib/api.js";
import { sameAddress } from "../lib/address.js";
import {
  CATEGORY_LABELS,
  digestCertificate,
  isIssuedAt,
  issueMemo,
  rejectMemo,
  toIssuedAt,
} from "../lib/canonical.js";
import type { Certificate, Claim } from "../lib/claimRules.js";
import { formatDate, formatDateRange } from "../lib/format.js";
import { last4 } from "../lib/qorexErrors.js";
import { useWallet } from "../state/wallet.js";
import { ClaimNotFound } from "./ClaimNotFound.js";

type Action = "approve" | "reject";

const REJECT_STEPS: [string, string, string] = ["Approve in QoreX", "Confirming on QoreChain", "Saving the decision"];
const ISSUE_STEPS: [string, string, string] = ["Approve in QoreX", "Confirming on QoreChain", "Recording the certificate"];

const rejectTxKey = (claimHash: string): string => `credora:reject-tx:${claimHash}`;
const issueTxKey = (claimHash: string): string => `credora:issue-tx:${claimHash}`;
/** issuedAt is chosen once, before signing, and kept with the tx so retries reuse it. */
const issuedAtKey = (claimHash: string): string => `credora:issue-at:${claimHash}`;

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable; the value still lives in memory for this page.
  }
}

/** The decision panel. The approve/reject logic is unchanged; only its presentation is new. */
function DecisionPanel({
  claim,
  issued,
  onDecided,
  onIssued,
}: {
  claim: Claim;
  issued: Certificate | null;
  onDecided: (claim: Claim) => void;
  onIssued: (certificate: Certificate) => void;
}): JSX.Element {
  const { address, refresh } = useWallet();
  const rejectFlow = useMemoTxFlow();
  const issueFlow = useMemoTxFlow();
  // Re-open the panel of a flow whose transaction is already on chain (e.g. after a reload).
  const [open, setOpen] = useState<Action | null>(() =>
    readStored(issueTxKey(claim.claimHash)) ? "approve" : readStored(rejectTxKey(claim.claimHash)) ? "reject" : null,
  );

  const isIssuer = address !== null && sameAddress(address, claim.issuer);
  const canDecide = isIssuer && claim.status === "pending";
  const anyBusy = rejectFlow.busy || issueFlow.busy;

  async function approve(): Promise<void> {
    const txKey = issueTxKey(claim.claimHash);
    const atKey = issuedAtKey(claim.claimHash);
    // Reuse the issuedAt that belongs to an already-sent tx; otherwise choose it now, before signing.
    const stored = issueFlow.storedTx(txKey) ? readStored(atKey) : null;
    const issuedAt = stored && isIssuedAt(stored) ? stored : toIssuedAt();
    writeStored(atKey, issuedAt);

    const { certHash } = await digestCertificate(claim, issuedAt);
    const saved = await issueFlow.run(txKey, {
      from: claim.issuer,
      to: claim.holder,
      memo: issueMemo(certHash),
      save: (txHash) => issueCertificate({ claimHash: claim.claimHash, issuedAt, txHash }),
    });
    if (saved) {
      writeStored(atKey, null);
      setOpen(null);
      void refresh();
      onIssued(saved.certificate);
      onDecided(saved.claim);
    }
  }

  async function reject(): Promise<void> {
    const saved = await rejectFlow.run(rejectTxKey(claim.claimHash), {
      from: claim.issuer,
      to: claim.holder,
      memo: rejectMemo(claim.claimHash),
      save: (txHash) => rejectClaim(claim.claimHash, txHash),
    });
    if (saved) {
      setOpen(null);
      void refresh();
      onDecided(saved);
    }
  }

  // Outcome after a decision (or when the claim was already decided).
  if (claim.status !== "pending") {
    const certHash = issued?.certHash ?? claim.certHash;
    const approved = claim.status === "approved" || claim.status === "revoked" || certHash !== null;
    return (
      <Panel>
        <h2 className="text-base font-semibold">Decision</h2>
        <p className={`mt-3 flex items-center gap-2 font-medium ${approved ? "text-verified" : "text-revoked"}`}>
          {approved ? <CheckIcon /> : <CrossIcon />}
          {approved ? (claim.status === "revoked" ? "Issued, later revoked" : "Approved and issued") : "Rejected"}
        </p>
        {issued && (
          <div className="mt-3 text-sm">
            <span className="text-secondary">Certificate ID </span>
            <HashText value={issued.certHash} />
          </div>
        )}
        <div className="mt-4 flex flex-col gap-2">
          {certHash && <ButtonLink to={`/certificates/${certHash}`}>View certificate</ButtonLink>}
          <ButtonLink to="/inbox" variant="secondary">
            Back to inbox
          </ButtonLink>
        </div>
      </Panel>
    );
  }

  return (
    <Panel>
      <h2 className="text-base font-semibold">Your decision</h2>
      {!address && (
        <p className="mt-2 text-sm text-secondary">Connect QoreX with the issuer's address to approve or reject this claim.</p>
      )}
      {address && !isIssuer && (
        <p className="mt-2 text-sm text-secondary">
          Only the issuer named on this claim ({last4(claim.issuer)}) can approve or reject it. You're connected as{" "}
          {last4(address)}.
        </p>
      )}

      {canDecide && (
        <div className="mt-3 flex flex-col gap-4">
          {open === null && (
            <>
              <p className="text-sm text-secondary">
                Approving signs this certificate with your post-quantum key and records it on QoreChain. It costs 1 uqor
                plus a small fee. You can revoke it later.
              </p>
              <div className="flex flex-col gap-2">
                <Button onClick={() => setOpen("approve")} disabled={anyBusy} className="w-full">
                  Approve and issue
                </Button>
                <Button variant="danger" onClick={() => setOpen("reject")} disabled={anyBusy} className="w-full">
                  Reject
                </Button>
              </div>
            </>
          )}

          {open === "approve" && (
            <TxPanel
              flow={issueFlow}
              steps={ISSUE_STEPS}
              explanation="This records a certificate on QoreChain, signed with your post-quantum key. It sends 1 uqor to the holder and can't be undone (you can revoke it later)."
              confirmLabel="Yes, approve and issue"
              onRun={() => void approve()}
              onCancel={() => setOpen(null)}
              onDiscard={() => {
                issueFlow.discard(issueTxKey(claim.claimHash));
                writeStored(issuedAtKey(claim.claimHash), null);
              }}
            />
          )}

          {open === "reject" && (
            <TxPanel
              flow={rejectFlow}
              steps={REJECT_STEPS}
              explanation="Rejecting sends 1 uqor from your wallet back to the holder, with a memo that records the rejection on QoreChain. It can't be undone."
              confirmLabel="Yes, reject"
              onRun={() => void reject()}
              onCancel={() => setOpen(null)}
              onDiscard={() => rejectFlow.discard(rejectTxKey(claim.claimHash))}
            />
          )}
        </div>
      )}
    </Panel>
  );
}

/** /inbox/:claimId — the issuer's review page. */
export function InboxClaim(): JSX.Element {
  const { claimId = "" } = useParams();
  const { data: claim, error, loading, reload, setData } = useAsync(() => getClaim(claimId.toLowerCase()), [claimId]);
  const [issued, setIssued] = useState<Certificate | null>(null);
  useDocumentTitle(claim ? `Review: ${claim.title}` : "Review a claim");

  if (loading && claim === undefined) return <Loading label="Loading the claim" />;
  if (error) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Review a claim" />
        <LoadError message={error} onRetry={reload} />
      </div>
    );
  }
  if (!claim) return <ClaimNotFound backTo="/inbox" backLabel="Go to the inbox" />;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={claim.title}
        meta={
          <>
            <StatusPill status={claim.status} />
            <span>
              Submitted {formatDate(claim.createdAt)} by <span className="font-mono">{last4(claim.holder)}</span>
            </span>
          </>
        }
      />

      {/* Desktop: main column + sticky decision panel. Phone: details first, then the decision. */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="claim-heading" className="flex flex-col gap-3">
            <h2 id="claim-heading" className="text-lg font-semibold">
              Claim
            </h2>
            <Panel>
              <dl className="-my-3 divide-y divide-line">
                <DefRow label="Claimant">
                  <AddressChip address={claim.holder} />
                </DefRow>
                <DefRow label="Category">{CATEGORY_LABELS[claim.category]}</DefRow>
                <DefRow label="Dates">{formatDateRange(claim.startDate, claim.endDate)}</DefRow>
                <DefRow label="Description">
                  <p className="whitespace-pre-wrap">{claim.description}</p>
                </DefRow>
                <DefRow label="Submit transaction">
                  <HashText value={claim.submitTx} className="text-sm" />
                </DefRow>
              </dl>
            </Panel>
          </section>

          {/* Only while undecided: once issued, the real certificate exists and is linked from the panel. */}
          {claim.status === "pending" && (
          <section aria-labelledby="preview-heading" className="flex flex-col gap-3">
            <h2 id="preview-heading" className="text-lg font-semibold">
              Certificate preview
            </h2>
            <p className="text-sm text-secondary">
              What the holder receives if you approve. The certificate ID and issue date are assigned when you sign.
            </p>
            <CertificateDocument
              seed={claim.claimHash}
              holder={claim.holder}
              issuer={claim.issuer}
              title={claim.title}
              category={CATEGORY_LABELS[claim.category]}
              dates={formatDateRange(claim.startDate, claim.endDate)}
              previewLabel="Preview, not issued yet"
              pendingText="Assigned when issued"
            />
          </section>
          )}
        </div>

        <aside aria-label="Decision" className="min-w-0 lg:sticky lg:top-8">
          <DecisionPanel claim={claim} issued={issued} onDecided={setData} onIssued={setIssued} />
        </aside>
      </div>
    </div>
  );
}
