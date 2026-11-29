import { useState } from "react";
import { useParams } from "react-router";

import { Button, ButtonLink } from "../components/Button.js";
import { HashText } from "../components/HashText.js";
import { AlertIcon, CheckIcon } from "../components/Icons.js";
import { Panel } from "../components/Panel.js";
import { StepProgress } from "../components/StepProgress.js";
import { TechnicalDetails } from "../components/TechnicalDetails.js";
import { ClaimDetailsView } from "../features/ClaimDetailsView.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { progressSteps, useMemoTxFlow } from "../features/useMemoTxFlow.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { getClaim, issueCertificate, rejectClaim } from "../lib/api.js";
import { sameAddress } from "../lib/address.js";
import { digestCertificate, isIssuedAt, issueMemo, rejectMemo, toIssuedAt } from "../lib/canonical.js";
import type { Certificate, Claim } from "../lib/claimRules.js";
import { PageColumn } from "../layout/AppShell.js";
import { useWallet } from "../state/wallet.js";
import { ClaimNotFound } from "./ClaimNotFound.js";

type Flow = ReturnType<typeof useMemoTxFlow>;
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

/** Confirmation text, step progress, errors and the action buttons for one tx flow. */
function TxPanel({
  flow,
  steps,
  explanation,
  confirmLabel,
  onRun,
  onCancel,
  onDiscard,
}: {
  flow: Flow;
  steps: [string, string, string];
  explanation: string;
  confirmLabel: string;
  onRun: () => void;
  onCancel: () => void;
  onDiscard: () => void;
}): JSX.Element {
  const { state, busy } = flow;
  const retryLabel =
    state.txHash && state.failedAt === "saving" && !state.permanent
      ? "Try saving again"
      : state.txHash && state.failedAt === "confirming"
        ? "Check again"
        : null;

  return (
    <div className="flex flex-col gap-3 rounded-panel border border-line px-4 py-4">
      <p>{explanation}</p>
      {(busy || state.failedAt) && <StepProgress steps={progressSteps(state, steps)} />}
      {state.error && (
        <div role="alert" className="flex flex-col gap-2">
          <p className="flex items-start gap-2 text-sm">
            <AlertIcon className="mt-0.5 shrink-0 text-seal-red" />
            <span>
              {state.error}
              {state.txHash &&
                state.failedAt === "saving" &&
                !state.permanent &&
                " Your transaction is already on QoreChain, so trying again won't send another one."}
            </span>
          </p>
          <TechnicalDetails detail={state.detail} />
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {!(state.permanent && state.txHash) && (
          <Button onClick={onRun} loading={busy}>
            {busy ? steps[["signing", "confirming", "saving"].indexOf(state.step)] : (retryLabel ?? confirmLabel)}
          </Button>
        )}
        {!busy && !state.txHash && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        {!busy && state.permanent && state.txHash && (
          <Button variant="ghost" onClick={onDiscard}>
            Discard this attempt
          </Button>
        )}
      </div>
    </div>
  );
}

function ReviewActions({
  claim,
  onDecided,
  onIssued,
}: {
  claim: Claim;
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

  return (
    <Panel title="Your decision">
      {!address && <p className="text-ink-muted">Connect QoreX with the issuer's address to review this claim.</p>}
      {address && !isIssuer && (
        <p className="text-ink-muted">Only the issuer named on this claim can approve or reject it.</p>
      )}
      {isIssuer && claim.status !== "pending" && (
        <p className="flex items-center gap-2">
          <CheckIcon className="text-seal-green" />
          You've already decided on this claim. It's {claim.status === "approved" ? "issued" : claim.status}.
        </p>
      )}

      {canDecide && (
        <div className="flex flex-col gap-4">
          {open === null && (
            <div className="flex flex-wrap items-start gap-3">
              <Button onClick={() => setOpen("approve")} disabled={anyBusy}>
                Approve and issue
              </Button>
              <Button variant="secondary" onClick={() => setOpen("reject")} disabled={anyBusy}>
                Reject
              </Button>
            </div>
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

function IssuedNotice({ certificate }: { certificate: Certificate }): JSX.Element {
  return (
    <div role="status" className="flex flex-col gap-3 rounded-panel border border-seal-green/60 bg-surface px-5 py-4">
      <p className="flex items-center gap-2 text-lg font-semibold">
        <CheckIcon className="text-seal-green" />
        Certificate issued
      </p>
      <div className="text-sm">
        <span className="text-ink-muted">Certificate ID </span>
        <HashText value={certificate.certHash} />
      </div>
      <div>
        <ButtonLink to={`/certificates/${certificate.certHash}`}>View the certificate</ButtonLink>
      </div>
    </div>
  );
}

/** /inbox/:claimId — the issuer's review page. */
export function InboxClaim(): JSX.Element {
  const { claimId = "" } = useParams();
  const { data: claim, error, loading, reload, setData } = useAsync(() => getClaim(claimId.toLowerCase()), [claimId]);
  const [issued, setIssued] = useState<Certificate | null>(null);
  useDocumentTitle(claim ? `Review: ${claim.title}` : "Review a claim");

  if (loading && claim === undefined) {
    return (
      <PageColumn>
        <Loading label="Loading the claim" />
      </PageColumn>
    );
  }
  if (error) {
    return (
      <PageColumn>
        <h1 className="text-3xl font-semibold">Review a claim</h1>
        <LoadError message={error} onRetry={reload} />
      </PageColumn>
    );
  }
  if (!claim) return <ClaimNotFound backTo="/inbox" backLabel="Go to the issuer inbox" />;

  return (
    <PageColumn>
      {issued && <IssuedNotice certificate={issued} />}
      <ClaimDetailsView claim={claim} />
      {!issued && claim.status === "approved" && claim.certHash && (
        <div>
          <ButtonLink to={`/certificates/${claim.certHash}`} variant="secondary">
            View the certificate
          </ButtonLink>
        </div>
      )}
      <ReviewActions claim={claim} onDecided={setData} onIssued={setIssued} />
    </PageColumn>
  );
}
