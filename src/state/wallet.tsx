import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

import { describeError, errorMessage as rawMessage } from "../lib/errors.js";
import { connectQorex, getPqcKeyStatus, getQorBalance, type PqcStatus } from "../lib/qorechain.js";

export type WalletErrorKind = "missing" | "rejected" | "outdated" | "network" | "unknown";
export type WalletError = { kind: WalletErrorKind; message: string };

export type WalletState = {
  address: string | null;
  balance: number | null;
  pqc: PqcStatus | null;
  loading: boolean;
  error: WalletError | null;
  connect: () => Promise<void>;
  /** Clears local state only. QoreX itself stays connected to the site. */
  disconnect: () => void;
  refresh: () => Promise<void>;
  clearError: () => void;
};

const WalletContext = createContext<WalletState | null>(null);

function errorMessage(e: unknown): string {
  console.error("[Credora] QoreX connect / account read failed", e, `\n${describeError(e)}`);
  return rawMessage(e);
}

function classifyConnectError(e: unknown): WalletError {
  const message = errorMessage(e);
  if (/not detected/i.test(message)) {
    return { kind: "missing", message: "QoreX wasn't found. Install the QoreX extension and refresh this page." };
  }
  if (/can't sign|update qorex/i.test(message)) {
    return { kind: "outdated", message };
  }
  if (/locked/i.test(message)) {
    return { kind: "rejected", message: `QoreX is locked ("${message}"). Open the QoreX extension, unlock it, then connect again.` };
  }
  if (/reject|denied|declin|cancel/i.test(message)) {
    return { kind: "rejected", message: "The connection request was declined in QoreX. Connect again when you're ready." };
  }
  return { kind: "unknown", message: `Couldn't connect to QoreX. ${message}` };
}

function networkError(e: unknown): WalletError {
  return {
    kind: "network",
    message: `Connected, but your balance and key status couldn't be read from QoreChain. ${errorMessage(e)}`,
  };
}

export function WalletProvider({ children }: { children: ReactNode }): JSX.Element {
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [pqc, setPqc] = useState<PqcStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<WalletError | null>(null);
  // Bumped on every connect/disconnect so late responses from an old session are ignored.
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
    try {
      const addr = await connectQorex();
      if (current !== session.current) return;
      setAddress(addr);
      await readAccount(addr, current);
    } catch (e) {
      if (current === session.current) setError(classifyConnectError(e));
    } finally {
      if (current === session.current) setLoading(false);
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
  }, []);

  const clearError = useCallback((): void => setError(null), []);

  const value = useMemo<WalletState>(
    () => ({ address, balance, pqc, loading, error, connect, disconnect, refresh, clearError }),
    [address, balance, pqc, loading, error, connect, disconnect, refresh, clearError],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet(): WalletState {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used inside <WalletProvider>.");
  return ctx;
}
