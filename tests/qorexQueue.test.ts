/** One QoreX request at a time: the queue, the quiet-check suppression and the retry rule. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const BUSY_TEXT = "QoreX: a request from this site is already waiting for your answer.";
const HOLDER = `qor1${"a".repeat(38)}`;
const ISSUER = `qor1${"b".repeat(38)}`;

/** A fake QoreX that records how many of its calls are open at once. */
function fakeNative() {
  let open = 0;
  const log = { maxOpen: 0, calls: [] as string[] };
  const track =
    <T,>(name: string, impl: () => Promise<T>) =>
    async (..._args: unknown[]): Promise<T> => {
      open += 1;
      log.maxOpen = Math.max(log.maxOpen, open);
      log.calls.push(name);
      try {
        return await impl();
      } finally {
        open -= 1;
      }
    };
  const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const native = {
    enable: vi.fn(track("enable", async () => delay(5))),
    getKey: vi.fn(track("getKey", async () => (await delay(5), { bech32Address: HOLDER }))),
    signAndBroadcast: vi.fn(track("signAndBroadcast", async () => (await delay(5), { txHash: "AB", code: 0, shield: "shielded" }))),
  };
  return { native, log };
}

let current: ReturnType<typeof fakeNative>["native"] | null = null;

vi.mock("@qorechain/qorex-types", () => ({
  getQorexNative: () => current,
  hasCapability: () => true,
  qorexSignAndBroadcast: (request: unknown) => current!.signAndBroadcast(request as never),
}));

// Fresh module state (queue, flow counter) for every test.
async function load() {
  vi.resetModules();
  const queue = await import("../src/lib/qorexQueue.js");
  const chain = await import("../src/lib/qorechain.js");
  const errors = await import("../src/lib/qorexErrors.js");
  return { ...queue, ...chain, ...errors };
}

beforeEach(() => {
  current = null;
});
afterEach(() => {
  vi.useRealTimers();
});

describe("runQorex", () => {
  it("never runs two calls at once and keeps their order", async () => {
    const { runQorex } = await load();
    let open = 0;
    let maxOpen = 0;
    const order: number[] = [];
    const call = (i: number, ms: number) => async () => {
      open += 1;
      maxOpen = Math.max(maxOpen, open);
      await new Promise((r) => setTimeout(r, ms));
      order.push(i);
      open -= 1;
      return i;
    };
    const results = await Promise.all([30, 5, 20, 1, 10].map((ms, i) => runQorex(call(i, ms))));
    expect(results).toEqual([0, 1, 2, 3, 4]);
    expect(order).toEqual([0, 1, 2, 3, 4]);
    expect(maxOpen).toBe(1);
  });

  it("a failed call doesn't block the next one", async () => {
    const { runQorex } = await load();
    const failed = runQorex(() => Promise.reject(new Error("nope")));
    const next = runQorex(async () => "ok");
    await expect(failed).rejects.toThrow("nope");
    await expect(next).resolves.toBe("ok");
  });

  it("reports busy while a call is queued or in flight, and idle afterwards", async () => {
    const { runQorex, qorexBusy, whenQorexIdle } = await load();
    expect(qorexBusy()).toBe(false);
    let release!: () => void;
    const p = runQorex(() => new Promise<void>((r) => (release = r)));
    expect(qorexBusy()).toBe(true);
    let idle = false;
    void whenQorexIdle().then(() => (idle = true));
    await Promise.resolve();
    expect(idle).toBe(false);
    release();
    await p;
    await whenQorexIdle();
    expect(idle).toBe(true);
    expect(qorexBusy()).toBe(false);
  });

  it("the quiet account check and a signing flow's QoreX calls never overlap", async () => {
    const { native, log } = fakeNative();
    current = native;
    const { readQorexActiveAddress, sendHybridMemo } = await load();
    // Focus check fires just as "Sign and submit" is clicked.
    const [active, sent] = await Promise.all([readQorexActiveAddress(), sendHybridMemo(HOLDER, ISSUER, "credora:v1:claim:x")]);
    expect(active).toBe(HOLDER);
    expect(sent.txHash).toBe("AB");
    expect(log.maxOpen).toBe(1);
    expect(log.calls).toEqual(["getKey", "enable", "getKey", "signAndBroadcast"]);
  });
});

describe("quiet account check scheduling", () => {
  async function scheduler(overrides: { visible?: boolean } = {}) {
    vi.useFakeTimers();
    const mod = await load();
    const check = vi.fn(async () => undefined);
    const s = mod.createAccountCheckScheduler({ check, isVisible: () => overrides.visible ?? true, debounceMs: 1000 });
    return { ...mod, check, s };
  }

  it("is debounced: a burst of focus/visibility events gives one check, 1s after the last", async () => {
    const { check, s } = await scheduler();
    s.trigger();
    await vi.advanceTimersByTimeAsync(600);
    s.trigger(); // focus + visibilitychange arrive together
    s.trigger();
    await vi.advanceTimersByTimeAsync(999);
    expect(check).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("is suppressed for the whole of a signing flow", async () => {
    const { check, s, beginSigningFlow, signingFlowActive } = await scheduler();
    const end = beginSigningFlow();
    expect(signingFlowActive()).toBe(true);
    s.trigger();
    await vi.advanceTimersByTimeAsync(5000);
    expect(check).not.toHaveBeenCalled();
    end();
    end(); // ending twice is harmless
    expect(signingFlowActive()).toBe(false);
    s.trigger();
    await vi.advanceTimersByTimeAsync(1000);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("is skipped while any QoreX call is in flight", async () => {
    const { check, s, runQorex } = await scheduler();
    let release!: () => void;
    const call = runQorex(() => new Promise<void>((r) => (release = r)));
    s.trigger();
    await vi.advanceTimersByTimeAsync(1000);
    expect(check).not.toHaveBeenCalled();
    release();
    await call;
  });

  it("is skipped when the page isn't visible, and cancel() drops a pending check", async () => {
    const hidden = await scheduler({ visible: false });
    hidden.s.trigger();
    await vi.advanceTimersByTimeAsync(1000);
    expect(hidden.check).not.toHaveBeenCalled();

    const visible = await scheduler();
    visible.s.trigger();
    visible.s.cancel();
    await vi.advanceTimersByTimeAsync(1000);
    expect(visible.check).not.toHaveBeenCalled();
  });
});

describe("retry rule for 'already waiting'", () => {
  it("maps the error to the plain message", async () => {
    const { classifyQorexError, qorexMessage, QorexSignError } = await load();
    expect(classifyQorexError(new Error(BUSY_TEXT))).toBe("busy");
    expect(classifyQorexError({ message: BUSY_TEXT })).toBe("busy");
    expect(qorexMessage(new Error(BUSY_TEXT))).toBe(
      "QoreX already has a request open. Open QoreX to answer or cancel it, then try again. Nothing was sent.",
    );
    expect(qorexMessage(new QorexSignError(new Error(BUSY_TEXT)))).toMatch(/already has a request open/);
  });

  it("enable/getKey: waits for the in-flight call to settle, then ~1s, then retries once", async () => {
    vi.useFakeTimers();
    const { retrySessionStepOnce, runQorex } = await load();
    let release!: () => void;
    const inFlight = runQorex(() => new Promise<void>((r) => (release = r)));
    const step = vi.fn().mockRejectedValueOnce(new Error(BUSY_TEXT)).mockResolvedValueOnce("key");
    const result = retrySessionStepOnce(step);
    await vi.advanceTimersByTimeAsync(5000);
    expect(step).toHaveBeenCalledTimes(1); // still waiting for the in-flight call
    release();
    await inFlight;
    await vi.advanceTimersByTimeAsync(999);
    expect(step).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toBe("key");
    expect(step).toHaveBeenCalledTimes(2);
  });

  it("retries only once, and never for other errors", async () => {
    const { retrySessionStepOnce } = await load();
    const twice = vi.fn().mockRejectedValue(new Error(BUSY_TEXT));
    await expect(retrySessionStepOnce(twice, { busyDelayMs: 0 })).rejects.toThrow(/already waiting/);
    expect(twice).toHaveBeenCalledTimes(2);

    const declined = vi.fn().mockRejectedValue(new Error("User rejected the request"));
    await expect(retrySessionStepOnce(declined, { busyDelayMs: 0 })).rejects.toThrow(/rejected/);
    expect(declined).toHaveBeenCalledTimes(1);
  });

  it("sendHybridMemo retries enable once when QoreX is busy, then signs once", async () => {
    vi.useFakeTimers();
    const { native } = fakeNative();
    native.enable.mockRejectedValueOnce(new Error(BUSY_TEXT));
    current = native;
    const { sendHybridMemo } = await load();
    const sent = sendHybridMemo(HOLDER, ISSUER, "credora:v1:claim:x");
    await vi.advanceTimersByTimeAsync(2000);
    await expect(sent).resolves.toMatchObject({ txHash: "AB" });
    expect(native.enable).toHaveBeenCalledTimes(2);
    expect(native.signAndBroadcast).toHaveBeenCalledTimes(1);
  });

  it("never retries signAndBroadcast, even when QoreX says it's busy", async () => {
    const { native } = fakeNative();
    native.signAndBroadcast.mockRejectedValue(new Error(BUSY_TEXT));
    current = native;
    const { sendHybridMemo, QorexSignError, qorexMessage } = await load();
    const error = await sendHybridMemo(HOLDER, ISSUER, "credora:v1:claim:x").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(QorexSignError);
    expect(qorexMessage(error)).toMatch(/already has a request open/);
    expect(native.signAndBroadcast).toHaveBeenCalledTimes(1);
  });
});
