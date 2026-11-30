import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { describeError, errorMessage as rawMessage } from "../lib/errors.js";
import {
  connectQorex,
  getPqcKeyStatus,
  getQorBalance,
  readQorexActiveAddress,
  type PqcStatus,
} from "../lib/qorechain.js";
import { classifyQorexError, detectAccountSwitch, last4, qorexMessage } from "../lib/qorexErrors.js";
import { createAccountCheckScheduler } from "../lib/qorexQueue.js";

export type WalletErrorKind = "missing" | "rejected" | "outdated" | "network" | "unknown";
export type WalletError = { kind: WalletErrorKind; message: string };

/** How long Connect waits before showing the "click the QoreX icon" hint. */
export const SLOW_CONNECT_MS = 15_000;

export type WalletState = {
  address: string | null;
  balance: number | null;
  pqc: PqcStatus | null;
  loading: boolean;
  error: WalletError | null;
  /** True while a connect has been waiting on QoreX for longer than SLOW_CONNECT_MS. */
  slowConnect: boolean;
  /** Short informational message (e.g. "Switched to …abcd"), shown as a toast. */
  notice: string | null;
  connect: () => Promise<void>;
  /** Clears local state only. QoreX itself stays connected to the site. */
  disconnect: () => void;
  refresh: () => Promise<void>;
  clearError: () => void;
  clearNotice: () => void;
};

const WalletContext = createContext<WalletState | null>(null);

function logged(e: unknown): string {
  console.error("[Credora] QoreX connect / account read failed", e, `\n${describeError(e)}`);
  return rawMessage(e);
}

function classifyConnectError(e: unknown): WalletError {
  const message = logged(e);
  const kind = classifyQorexError(e);
  if (kind === "missing") return { kind: "missing", message: qorexMessage(e) };
  if (/can't sign|update qorex/i.test(message)) return { kind: "outdated", message };
  if (kind === "locked" || kind === "rejected" || kind === "disconnected" || kind === "busy") {
    return { kind: "rejected", message: qorexMessage(e) };
  }
  return { kind: "unknown", message: `Couldn't connect to QoreX. ${message}` };
}

function networkError(e: unknown): WalletError {
  return {
    kind: "network",
    message: `Connected, but your balance and key status couldn't be read from QoreChain. ${logged(e)}`,
  };
}

export function WalletProvider({ children }: { children: ReactNode }): JSX.Element {
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [pqc, setPqc] = useState<PqcStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<WalletError | null>(null);
  const [slowConnect, setSlowConnect] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // Bumped on every connect/disconnect/switch so late responses from an old session are ignored.
  const session = useRef(0);

  const readAccount = useCallback(async (addr: string, current: number): Promise<void> => {
    try {
      const [b, p] = await Promise.all([getQorBalance(addr), getPqcKeyStatus(addr)]);
      if (current !== session.current) return;
      setBalance(b);
      setPqc(p);
    } catch (e) {
      if (current === session.current) setError(networkError(e));
    }
  }, []);

  const connect = useCallback(async (): Promise<void> => {
    const current = ++session.current;
    setLoading(true);
    setError(null);
    setSlowConnect(false);
    const slowTimer = window.setTimeout(() => {
      if (current === session.current) setSlowConnect(true);
    }, SLOW_CONNECT_MS);
    try {
      // connectQorex is only enable + getKey; it retries once itself (dropped channel / QoreX busy).
      const addr = await connectQorex();
      if (current !== session.current) return;
      setAddress(addr);
      await readAccount(addr, current);
    } catch (e) {
      if (current === session.current) setError(classifyConnectError(e));
    } finally {
      window.clearTimeout(slowTimer);
      if (current === session.current) {
        setLoading(false);
        setSlowConnect(false);
      }
    }
  }, [readAccount]);

  const refresh = useCallback(async (): Promise<void> => {
    if (!address) return;
    const current = session.current;
    setLoading(true);
    try {
      await readAccount(address, current);
    } finally {
      if (current === session.current) setLoading(false);
    }
  }, [address, readAccount]);

  const disconnect = useCallback((): void => {
    session.current += 1;
    setAddress(null);
    setBalance(null);
    setPqc(null);
    setError(null);
    setLoading(false);
    setSlowConnect(false);
  }, []);

  // When the tab comes back, quietly ask QoreX for its active account (getKey only, never enable(),
  // so no popup). If the user switched accounts in QoreX meanwhile, follow it. Debounced, and
  // skipped while a signing flow is active or any QoreX call is in flight (src/lib/qorexQueue.ts).
  useEffect(() => {
    if (!address) return;
    const scheduler = createAccountCheckScheduler({
      isVisible: () => document.visibilityState === "visible",
      check: async () => {
        const before = session.current;
        const active = await readQorexActiveAddress();
        const next = detectAccountSwitch(address, active);
        if (!next || before !== session.current) return;
        const current = ++session.current;
        setAddress(next);
        setBalance(null);
        setPqc(null);
        setError(null);
        setNotice(`Switched to ${last4(next)}`);
        await readAccount(next, current);
      },
    });
    window.addEventListener("focus", scheduler.trigger);
    document.addEventListener("visibilitychange", scheduler.trigger);
    return () => {
      scheduler.cancel();
      window.removeEventListener("focus", scheduler.trigger);
      document.removeEventListener("visibilitychange", scheduler.trigger);
    };
  }, [address, readAccount]);

  const clearError = useCallback((): void => setError(null), []);
  const clearNotice = useCallback((): void => setNotice(null), []);

  const value = useMemo<WalletState>(
    () => ({
      address,
      balance,
      pqc,
      loading,
      error,
      slowConnect,
      notice,
      connect,
      disconnect,
      refresh,
      clearError,
      clearNotice,
    }),
    [address, balance, pqc, loading, error, slowConnect, notice, connect, disconnect, refresh, clearError, clearNotice],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletState {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside <WalletProvider>.");
  return ctx;
}
