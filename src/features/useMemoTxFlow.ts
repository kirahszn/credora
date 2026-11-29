import { useCallback, useRef, useState } from "react";

import type { ProgressStep } from "../components/StepProgress.js";
import { ApiError } from "../lib/api.js";
import { describeError, errorMessage } from "../lib/errors.js";
import { fetchHybridEvidence, sendHybridMemo } from "../lib/qorechain.js";

/**
 * The write flow shared by "submit a claim" and "reject a claim":
 *   1. signing     hybrid-signed MsgSend with the memo, approved in QoreX
 *   2. confirming  wait until QoreChain has verified the ML-DSA-87 signature
 *   3. saving      hand the tx hash to the API, which re-verifies it
 *
 * Once a tx is on chain its hash is kept (in state and localStorage under
 * `storageKey`), so retries go straight back to confirming/saving and never
 * send a second transaction for the same memo.
 */

export type FlowStep = "idle" | "signing" | "confirming" | "saving" | "done";

export type FlowState = {
  step: FlowStep;
  txHash: string | null;
  error: string | null;
  /** The step that failed, if any. */
  failedAt: Exclude<FlowStep, "idle" | "done"> | null;
  /** True when the server said the request can't succeed as sent (4xx other than 409). */
  permanent: boolean;
  /** Raw error as JSON (name, message, code, details…), for the "technical details" box. */
  detail: string | null;
};

const INITIAL: FlowState = { step: "idle", txHash: null, error: null, failedAt: null, permanent: false, detail: null };

/** Friendlier wording for QoreX refusals we recognise; the raw error stays in `detail`. */
function signingMessage(raw: unknown): string {
  const message = errorMessage(raw);
  if (/locked/i.test(message)) {
    return `QoreX says the wallet is locked ("${message}"). Open the QoreX extension, unlock it, then press the button again. Nothing was sent.`;
  }
  if (/reject|denied|declin|cancel/i.test(message)) {
    return `The request was declined in QoreX ("${message}"). Nothing was sent.`;
  }
  return message;
}

type RunOptions<T> = {
  from: string;
  to: string;
  memo: string;
  /** Saves the verified tx. */
  save: (txHash: string) => Promise<T>;
};

const ORDER = ["signing", "confirming", "saving"] as const;

/** Maps the flow state onto the three visible steps. */
export function progressSteps(state: FlowState, labels: [string, string, string]): ProgressStep[] {
  const active = state.step === "done" ? ORDER.length : ORDER.indexOf(state.step as (typeof ORDER)[number]);
  const failed = state.failedAt ? ORDER.indexOf(state.failedAt) : -1;
  return labels.map((label, i) => {
    if (state.step === "done") return { label, status: "done" };
    if (active >= 0) return { label, status: i < active ? "done" : i === active ? "current" : "upcoming" };
    if (failed >= 0) return { label, status: i < failed ? "done" : i === failed ? "failed" : "upcoming" };
    return { label, status: "upcoming" };
  });
}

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
    // Storage unavailable (private mode): the hash is still kept in memory.
  }
}

class StepError extends Error {
  constructor(
    readonly step: NonNullable<FlowState["failedAt"]>,
    message: string,
    readonly dropTx = false,
    readonly raw: unknown = undefined,
  ) {
    super(message);
  }
}

/** Logs the full raw error to the console and returns it as JSON for the UI. */
function report(where: string, raw: unknown): string {
  const detail = describeError(raw);
  console.error(`[Credora] ${where} failed`, raw, `\n${detail}`);
  return detail;
}

export function useMemoTxFlow(): {
  state: FlowState;
  busy: boolean;
  run: <T>(storageKey: string, options: RunOptions<T>) => Promise<T | null>;
  storedTx: (storageKey: string) => string | null;
  discard: (storageKey: string) => void;
} {
  const [state, setState] = useState<FlowState>(INITIAL);
  const running = useRef(false);

  const run = useCallback(async <T,>(storageKey: string, { from, to, memo, save }: RunOptions<T>): Promise<T | null> => {
    if (running.current) return null; // prevent double submission
    running.current = true;
    let txHash = readStored(storageKey);
    try {
      if (!txHash) {
        setState({ ...INITIAL, step: "signing" });
        let result;
        try {
          result = await sendHybridMemo(from, to, memo);
        } catch (e) {
          throw new StepError("signing", signingMessage(e), false, e);
        }
        if (result.code !== 0) {
          throw new StepError(
            "signing",
            `QoreChain rejected the transaction (code ${result.code}). Nothing was saved.`,
            false,
            result,
          );
        }
        if (result.shield === "downgraded") {
          throw new StepError(
            "signing",
            "QoreX sent this transaction without a post-quantum signature (shield: downgraded), so it can't be used. Make sure your ML-DSA-87 key is registered in QoreX, then try again.",
            false,
            result,
          );
        }
        txHash = result.txHash;
        writeStored(storageKey, txHash);
      }

      setState({ ...INITIAL, step: "confirming", txHash });
      let evidence;
      try {
        evidence = await fetchHybridEvidence(txHash);
      } catch (e) {
        throw new StepError("confirming", errorMessage(e), false, e);
      }
      if (!evidence.chainVerified) {
        throw new StepError(
          "confirming",
          "QoreChain didn't verify a post-quantum signature for this transaction, so it can't be used. Nothing was saved; you can try again.",
          true,
          evidence,
        );
      }

      setState({ ...INITIAL, step: "saving", txHash });
      const saved = await save(txHash);
      writeStored(storageKey, null);
      setState({ ...INITIAL, step: "done", txHash });
      return saved;
    } catch (e) {
      if (e instanceof StepError) {
        if (e.dropTx) {
          writeStored(storageKey, null);
          txHash = null;
        }
        const detail = report(`Step "${e.step}"`, e.raw ?? e);
        setState({ step: "idle", txHash, error: e.message, failedAt: e.step, permanent: false, detail });
      } else {
        const permanent = e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 409;
        const detail = report('Step "saving"', e);
        setState({ step: "idle", txHash, error: errorMessage(e), failedAt: "saving", permanent, detail });
      }
      return null;
    } finally {
      running.current = false;
    }
  }, []);

  const storedTx = useCallback((storageKey: string) => readStored(storageKey), []);

  const discard = useCallback((storageKey: string) => {
    writeStored(storageKey, null);
    setState(INITIAL);
  }, []);

  return { state, busy: state.step === "signing" || state.step === "confirming" || state.step === "saving", run, storedTx, discard };
}
