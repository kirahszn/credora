/**
 * Plain-English messages for QoreX failures, shared by Connect and every signing flow.
 * Pure: no DOM, no QoreX calls. The raw error is still shown under "Technical details".
 */
import { errorMessage } from "./errors.js";

export type QorexErrorKind = "locked" | "disconnected" | "busy" | "mismatch" | "rejected" | "missing" | "other";

/** …abcd: the last four characters of an address. */
export function last4(address: string): string {
  return `…${address.trim().slice(-4)}`;
}

/** Thrown when QoreX's active account isn't the one connected in Credora. */
export class AccountMismatchError extends Error {
  readonly name = "AccountMismatchError";
  constructor(
    readonly active: string,
    readonly expected: string,
  ) {
    super(
      `QoreX is set to ${last4(active || "????")}, but you're connected here as ${last4(expected)}. Switch accounts in QoreX, or reconnect here.`,
    );
  }
}

/**
 * Wraps an error thrown by signAndBroadcast itself (after the user may have approved), so the
 * message can avoid claiming "Nothing was sent" when that isn't certain.
 */
export class QorexSignError extends Error {
  readonly name = "QorexSignError";
  constructor(readonly original: unknown) {
    super(errorMessage(original));
  }
}

const DISCONNECTED = /message channel closed|extension context invalidated|receiving end does not exist/i;
/** QoreX refuses a new request while this site already has one open, e.g. "…already waiting for your answer". */
const BUSY = /already (waiting|pending|open|in progress)|request (is )?already|pending request/i;

export function classifyQorexError(error: unknown): QorexErrorKind {
  if (error instanceof AccountMismatchError) return "mismatch";
  const message = errorMessage(error instanceof QorexSignError ? error.original : error);
  if (DISCONNECTED.test(message)) return "disconnected";
  if (BUSY.test(message)) return "busy";
  if (/locked/i.test(message)) return "locked";
  if (/not detected|not installed|QOREX_NOT_INSTALLED/i.test(message)) return "missing";
  if (/reject|denied|declin|cancel/i.test(message)) return "rejected";
  return "other";
}

export const QOREX_MESSAGES = {
  locked: "QoreX is locked. Unlock it, then press the button again. Nothing was sent.",
  disconnected:
    "QoreX stopped responding. Open chrome://extensions, reload QoreX, then try again. Nothing was sent.",
  disconnectedWhileSigning:
    "QoreX stopped responding while signing. Open chrome://extensions and reload QoreX. If you had already approved, the transaction may have been sent: check your QoreX activity before trying again.",
  busy: "QoreX already has a request open. Open QoreX to answer or cancel it, then try again. Nothing was sent.",
  rejected: "You declined in QoreX. Nothing was sent.",
  missing: "QoreX wasn't found. Install the QoreX extension and refresh this page.",
} as const;

/** The message to show for a QoreX failure. Unknown errors keep their own text. */
export function qorexMessage(error: unknown): string {
  const kind = classifyQorexError(error);
  switch (kind) {
    case "mismatch":
      return (error as AccountMismatchError).message;
    case "disconnected":
      return error instanceof QorexSignError ? QOREX_MESSAGES.disconnectedWhileSigning : QOREX_MESSAGES.disconnected;
    case "busy":
      return QOREX_MESSAGES.busy;
    case "locked":
      return QOREX_MESSAGES.locked;
    case "rejected":
      return QOREX_MESSAGES.rejected;
    case "missing":
      return QOREX_MESSAGES.missing;
    default:
      return errorMessage(error);
  }
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Runs `step`; if it fails because QoreX's extension channel dropped, waits `delayMs` and runs it
 * exactly once more. Only for enable/getKey: never wrap signAndBroadcast with this.
 */
export async function retryOnceIfDisconnected<T>(step: () => Promise<T>, delayMs = 800): Promise<T> {
  try {
    return await step();
  } catch (error) {
    if (classifyQorexError(error) !== "disconnected") throw error;
    await sleep(delayMs);
    return step();
  }
}

/**
 * Account-switch detection for the focus check: returns the new address when QoreX's active
 * account is a different valid-looking address than the connected one, otherwise null.
 */
export function detectAccountSwitch(connected: string | null, active: string | null | undefined): string | null {
  if (!connected || !active) return null;
  const next = active.trim();
  if (!/^qor1[0-9a-z]{38}$/i.test(next)) return null;
  return next.toLowerCase() === connected.trim().toLowerCase() ? null : next.toLowerCase();
}
