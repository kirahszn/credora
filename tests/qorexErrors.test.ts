import { describe, expect, it, vi } from "vitest";

import {
  AccountMismatchError,
  classifyQorexError,
  detectAccountSwitch,
  last4,
  QorexSignError,
  QOREX_MESSAGES,
  qorexMessage,
  retryOnceIfDisconnected,
} from "../src/lib/qorexErrors.js";
import { qorAddress } from "./fixtures.js";

const A = qorAddress(1);
const B = qorAddress(2);

describe("qorexMessage", () => {
  it("maps 'wallet is locked'", () => {
    expect(qorexMessage(new Error("QoreX: wallet is locked"))).toBe(
      "QoreX is locked. Unlock it, then press the button again. Nothing was sent.",
    );
  });

  it.each([
    "A listener indicated an asynchronous response by returning true, but the message channel closed before a response was received",
    "Extension context invalidated.",
    "Could not establish connection. Receiving end does not exist.",
  ])("maps a dropped extension channel: %s", (message) => {
    expect(classifyQorexError(new Error(message))).toBe("disconnected");
    expect(qorexMessage(new Error(message))).toBe(
      "QoreX stopped responding. Open chrome://extensions, reload QoreX, then try again. Nothing was sent.",
    );
  });

  it("doesn't claim 'Nothing was sent' when signAndBroadcast itself lost the channel", () => {
    const error = new QorexSignError(new Error("Extension context invalidated."));
    expect(qorexMessage(error)).toBe(QOREX_MESSAGES.disconnectedWhileSigning);
    expect(qorexMessage(error)).not.toMatch(/Nothing was sent/);
  });

  it("still says 'Nothing was sent' when signing was declined or the wallet was locked", () => {
    expect(qorexMessage(new QorexSignError(new Error("Request rejected by user")))).toBe(
      "You declined in QoreX. Nothing was sent.",
    );
    expect(qorexMessage(new QorexSignError(new Error("QoreX: wallet is locked")))).toBe(QOREX_MESSAGES.locked);
  });

  it("maps an active-account mismatch with the last four characters of each address", () => {
    const error = new AccountMismatchError(B, A);
    expect(classifyQorexError(error)).toBe("mismatch");
    expect(qorexMessage(error)).toBe(
      `QoreX is set to ${last4(B)}, but you're connected here as ${last4(A)}. Switch accounts in QoreX, or reconnect here.`,
    );
    expect(last4(B)).toBe(`…${B.slice(-4)}`);
  });

  it.each(["User rejected the request.", "Request denied", "User declined", "cancelled by user"])(
    "maps user rejection: %s",
    (message) => {
      expect(qorexMessage(new Error(message))).toBe("You declined in QoreX. Nothing was sent.");
    },
  );

  it("handles plain objects from the page bridge, not just Errors", () => {
    expect(qorexMessage({ message: "QoreX: wallet is locked", code: 4100 })).toBe(QOREX_MESSAGES.locked);
  });

  it("keeps unknown errors' own text", () => {
    expect(qorexMessage(new Error("Memo is longer than 256 bytes."))).toBe("Memo is longer than 256 bytes.");
  });
});

describe("retryOnceIfDisconnected", () => {
  it("retries exactly once after a dropped channel, then succeeds", async () => {
    const step = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("Extension context invalidated."))
      .mockResolvedValueOnce(A);
    await expect(retryOnceIfDisconnected(step, 0)).resolves.toBe(A);
    expect(step).toHaveBeenCalledTimes(2);
  });

  it("gives up after the single retry", async () => {
    const step = vi.fn(async () => {
      throw new Error("Receiving end does not exist.");
    });
    await expect(retryOnceIfDisconnected(step, 0)).rejects.toThrow(/Receiving end/);
    expect(step).toHaveBeenCalledTimes(2);
  });

  it("does not retry other errors", async () => {
    const step = vi.fn(async () => {
      throw new Error("QoreX: wallet is locked");
    });
    await expect(retryOnceIfDisconnected(step, 0)).rejects.toThrow(/locked/);
    expect(step).toHaveBeenCalledTimes(1);
  });

  it("waits about 800ms before retrying by default", async () => {
    vi.useFakeTimers();
    try {
      const step = vi
        .fn<() => Promise<string>>()
        .mockRejectedValueOnce(new Error("message channel closed"))
        .mockResolvedValueOnce(A);
      const result = retryOnceIfDisconnected(step);
      await vi.advanceTimersByTimeAsync(799);
      expect(step).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      await expect(result).resolves.toBe(A);
      expect(step).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("detectAccountSwitch", () => {
  it("returns the new address when QoreX's active account changed", () => {
    expect(detectAccountSwitch(A, B)).toBe(B);
  });

  it("returns null when it's the same account (any case)", () => {
    expect(detectAccountSwitch(A, A.toUpperCase())).toBeNull();
  });

  it("returns null when not connected or QoreX didn't answer", () => {
    expect(detectAccountSwitch(null, B)).toBeNull();
    expect(detectAccountSwitch(A, null)).toBeNull();
    expect(detectAccountSwitch(A, undefined)).toBeNull();
    expect(detectAccountSwitch(A, "")).toBeNull();
  });

  it("ignores values that aren't QoreChain addresses", () => {
    expect(detectAccountSwitch(A, "0x1234")).toBeNull();
  });
});
