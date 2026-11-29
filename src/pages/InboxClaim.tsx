import { useId, useState } from "react";
import { useParams } from "react-router";

import { Button } from "../components/Button.js";
import { AlertIcon, CheckIcon } from "../components/Icons.js";
import { Panel } from "../components/Panel.js";
import { StepProgress } from "../components/StepProgress.js";
import { TechnicalDetails } from "../components/TechnicalDetails.js";
import { ClaimDetailsView } from "../features/ClaimDetailsView.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { progressSteps, useMemoTxFlow } from "../features/useMemoTxFlow.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { getClaim, rejectClaim } from "../lib/api.js";
import { sameAddress } from "../lib/address.js";
import { rejectMemo } from "../lib/canonical.js";
import type { Claim } from "../lib/claimRules.js";
import { PageColumn } from "../layout/AppShell.js";
import { useWallet } from "../state/wallet.js";
import { ClaimNotFound } from "./ClaimNotFound.js";

const STEP_LABELS: [string, string, string] = ["Approve in QoreX", "Confirming on QoreChain", "Saving the decision"];

const storageKeyFor = (claimHash: string): string => `credora:reject-tx:${claimHash}`;

function ReviewActions({ claim, onDecided }: { claim: Claim; onDecided: (claim: Claim) => void }): JSX.Element {
  const { address, refresh } = useWallet();
  const flow = useMemoTxFlow();
  const [confirming, setConfirming] = useState(false);
  const approveHelpId = useId();
  const { state, busy } = flow;

  const isIssuer = address !== null && sameAddress(address, claim.issuer);
  const canDecide = isIssuer && claim.status === "pending";

  async function reject(): Promise<void> {
    const saved = await flow.run(storageKeyFor(claim.claimHash), {
      from: claim.issuer,
      to: claim.holder,
      memo: rejectMemo(claim.claimHash),
      save: (txHash) => rejectClaim(claim.claimHash, txHash),
    });
    if (saved) {
      setConfirming(false);
      void refresh();
      onDecided(saved);
    }
  }

  const retryLabel =
    state.txHash && state.failedAt === "saving"
      ? "Try saving again"
      : state.txHash && state.failedAt === "confirming"
        ? "Check again"
        : null;

  return (
    <Panel title="Your decision">
      {!address && <p className="text-ink-muted">Connect QoreX with the issuer's address to review this claim.</p>}
      {address && !isIssuer && (
        <p className="text-ink-muted">Only the issuer named on this claim can approve or reject it.</p>
      )}
      {isIssuer && claim.status !== "pending" && (
        <p className="flex items-center gap-2">
          <CheckIcon className="text-seal-green" />
          You've already decided on this claim. It's {claim.status}.
        </p>
      )}

      {canDecide && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start gap-3">
            <div className="flex flex-col gap-1">
              <Button disabled aria-describedby={approveHelpId}>
                Approve and issue
              </Button>
              <p id={approveHelpId} className="text-sm text-ink-muted">
                Issuing comes in the next stage
              </p>
            </div>
            {!confirming && !retryLabel && (
              <Button variant="secondary" onClick={() => setConfirming(true)} disabled={busy}>
                Reject
              </Button>
            )}
          </div>

          {(confirming || retryLabel) && (
            <div className="flex flex-col gap-3 rounded-panel border border-line px-4 py-4">
              <p>
                Rejecting sends 1 uqor from your wallet back to the holder, with a memo that records the rejection on
                QoreChain. It can't be undone.
              </p>
              {(busy || state.failedAt) && <StepProgress steps={progressSteps(state, STEP_LABELS)} />}
              {state.error && (
                <div role="alert" className="flex flex-col gap-2">
                  <p className="flex items-start gap-2 text-sm">
                    <AlertIcon className="mt-0.5 shrink-0 text-seal-red" />
                    <span>
                      {state.error}
                      {state.txHash && state.failedAt === "saving" && !state.permanent &&
                        " Your transaction is already on QoreChain, so trying again won't send another one."}
                    </span>
                  </p>
                  <TechnicalDetails detail={state.detail} />
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => void reject()} loading={busy}>
                  {busy ? STEP_LABELS[["signing", "confirming", "saving"].indexOf(state.step)] : retryLabel ?? "Yes, reject"}
                </Button>
                {!busy && !state.txHash && (
                  <Button variant="ghost" onClick={() => setConfirming(false)}>
                    Cancel
                  </Button>
                )}
              </div>
            </div>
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
      <ClaimDetailsView claim={claim} />
      <ReviewActions claim={claim} onDecided={setData} />
    </PageColumn>
  );
}
