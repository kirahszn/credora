import { useEffect, useId, useRef, useState } from "react";

import { AddressChip } from "../components/AddressChip.js";
import { Button } from "../components/Button.js";
import { Spinner } from "../components/Spinner.js";
import { last4 } from "../lib/qorexErrors.js";
import { useWallet } from "../state/wallet.js";

/** Coloured dot plus words: key status is never shown by colour alone. */
export function KeyStatus({ compact = false }: { compact?: boolean }): JSX.Element | null {
  const { pqc, loading } = useWallet();
  if (!pqc) {
    return loading ? (
      <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
        <Spinner size={12} />
        {!compact && "Checking key"}
      </span>
    ) : null;
  }
  const ok = pqc.registered;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${ok ? "text-verified" : "text-pending"}`}>
      <span aria-hidden="true" className={`size-2 rounded-full ${ok ? "bg-verified" : "bg-pending"}`} />
      {ok ? "PQ key registered" : "Key not registered"}
    </span>
  );
}

/** Compact wallet chip (…last4 + key status) that opens a small menu with the address and Disconnect. */
export function WalletMenu({ align = "right" }: { align?: "left" | "right" }): JSX.Element | null {
  const { address, disconnect } = useWallet();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent): void => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!address) return null;

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 items-center gap-3 rounded-control border border-line-strong bg-surface px-3 text-sm hover:bg-subtle"
      >
        <span className="font-mono text-ink">{last4(address)}</span>
        <KeyStatus compact />
        <span className="sr-only">Wallet menu</span>
      </button>
      {open && (
        <div
          id={menuId}
          className={`absolute top-full z-50 mt-2 flex w-72 flex-col gap-3 rounded-panel border border-line bg-surface p-4 shadow-popover ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="flex flex-col gap-1">
            <span className="text-xs text-secondary">Connected as</span>
            <AddressChip address={address} />
          </div>
          <KeyStatus />
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              setOpen(false);
              disconnect();
            }}
          >
            Disconnect
          </Button>
        </div>
      )}
    </div>
  );
}

/** Stacked wallet controls for the workspace sidebar and phone sheets. */
export function WalletPanel(): JSX.Element {
  const { address, loading, connect, disconnect } = useWallet();
  if (!address) {
    return (
      <Button variant="secondary" onClick={() => void connect()} loading={loading} className="w-full">
        {loading ? "Waiting for QoreX" : "Connect QoreX"}
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-1.5 rounded-control border border-line bg-canvas p-3">
        <span className="font-mono text-sm text-ink" title={address}>
          {last4(address)}
          <span className="sr-only"> (full address {address})</span>
        </span>
        <KeyStatus />
      </div>
      <Button variant="ghost" onClick={disconnect} className="w-full justify-start px-3">
        Disconnect
      </Button>
    </div>
  );
}
