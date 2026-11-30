/**
 * One QoreX request at a time per page.
 *
 * QoreX refuses a request from a site that already has one open ("a request from this site is
 * already waiting for your answer"), so every call to the extension (enable, getKey,
 * signAndBroadcast) goes through `runQorex`, which runs them strictly one after another.
 * No DOM and no QoreX import here, so it can be unit-tested.
 */
import { classifyQorexError } from "./qorexErrors.js";

const noop = (): void => undefined;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

let tail: Promise<void> = Promise.resolve();
let pending = 0;

/** Runs `call` after every QoreX call queued before it has settled. */
export function runQorex<T>(call: () => Promise<T>): Promise<T> {
  pending += 1;
  const result = tail.then(call);
  tail = result.then(noop, noop).finally(() => {
    pending -= 1;
  });
  return result;
}

/** True while any QoreX call is queued or in flight. */
export function qorexBusy(): boolean {
  return pending > 0;
}

/** Resolves once every QoreX call queued so far has settled. */
export function whenQorexIdle(): Promise<void> {
  return tail;
}

/* ---------- Signing flows ---------- */

let activeFlows = 0;

/**
 * Marks a signing flow (submit, approve, reject, revoke) as active until the returned function is
 * called. While one is active the quiet account check doesn't run.
 */
export function beginSigningFlow(): () => void {
  activeFlows += 1;
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    activeFlows -= 1;
  };
}

export function signingFlowActive(): boolean {
  return activeFlows > 0;
}

/* ---------- Retry for the session step (enable / getKey only) ---------- */

/**
 * Runs `step` (enable and/or getKey, never signAndBroadcast). Retries it exactly once:
 * - QoreX's channel dropped: after `disconnectedDelayMs`;
 * - QoreX says a request is already waiting: after the queue is idle plus `busyDelayMs`.
 * Any other error, or a second failure, is thrown as is.
 */
export async function retrySessionStepOnce<T>(
  step: () => Promise<T>,
  { disconnectedDelayMs = 800, busyDelayMs = 1000 }: { disconnectedDelayMs?: number; busyDelayMs?: number } = {},
): Promise<T> {
  try {
    return await step();
  } catch (error) {
    const kind = classifyQorexError(error);
    if (kind === "disconnected") {
      await sleep(disconnectedDelayMs);
    } else if (kind === "busy") {
      await whenQorexIdle();
      await sleep(busyDelayMs);
    } else {
      throw error;
    }
    return step();
  }
}

/** Rejects with `message` if `promise` hasn't settled after `ms` (the promise itself keeps running). */
export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/* ---------- The quiet account check (on focus / tab visible) ---------- */

export const ACCOUNT_CHECK_DEBOUNCE_MS = 1000;

/**
 * Debounces focus/visibility events into one account check, `debounceMs` after the last event.
 * The check is skipped when the page isn't visible, a signing flow is active, or any QoreX call is
 * queued or in flight; it never overlaps itself.
 */
export function createAccountCheckScheduler({
  check,
  isVisible,
  debounceMs = ACCOUNT_CHECK_DEBOUNCE_MS,
}: {
  check: () => Promise<void>;
  isVisible: () => boolean;
  debounceMs?: number;
}): { trigger: () => void; cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;

  const fire = async (): Promise<void> => {
    timer = undefined;
    if (running || !isVisible() || signingFlowActive() || qorexBusy()) return;
    running = true;
    try {
      await check();
    } catch {
      // The check is best-effort; it must never surface an error.
    } finally {
      running = false;
    }
  };

  return {
    trigger: () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(() => void fire(), debounceMs);
    },
    cancel: () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    },
  };
}
