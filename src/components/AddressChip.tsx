import { useEffect, useState } from "react";

import { CheckIcon, CopyIcon } from "./Icons.js";

/** qor1abcdefgh…wxyz -> qor1abcd…wxyz */
export function shortenAddress(address: string): string {
  return address.length > 14 ? `${address.slice(0, 8)}…${address.slice(-4)}` : address;
}

type CopyState = "idle" | "copied" | "failed";

export function AddressChip({ address }: { address: string }): JSX.Element {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const id = window.setTimeout(() => setState("idle"), 1800);
    return () => window.clearTimeout(id);
  }, [state]);

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(address);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-control border border-line bg-subtle py-0.5 pl-2 pr-0.5">
      {/* qor1 + first 4 … last 4; the full address is in the tooltip and read to screen readers. */}
      <span className="font-mono text-sm text-ink" title={address}>
        <span aria-hidden="true">{shortenAddress(address)}</span>
        <span className="sr-only">{address}</span>
      </span>
      <button
        type="button"
        onClick={copy}
        className="inline-flex min-h-8 items-center gap-1 rounded-control px-2 text-xs font-medium text-violet hover:bg-surface"
      >
        {state === "copied" ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
        <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : "Copy"}</span>
      </button>
    </span>
  );
}
