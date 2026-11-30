import { Button } from "../components/Button.js";
import { AlertIcon } from "../components/Icons.js";
import { StepProgress } from "../components/StepProgress.js";
import { TechnicalDetails } from "../components/TechnicalDetails.js";
import { progressSteps, type useMemoTxFlow } from "./useMemoTxFlow.js";

type Flow = ReturnType<typeof useMemoTxFlow>;

/** Confirmation text, step progress, errors and the action buttons for one hybrid-signed tx flow. */
export function TxPanel({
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
