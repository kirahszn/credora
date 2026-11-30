import { useEffect, useState } from "react";

import { CheckIcon, CopyIcon } from "./Icons.js";

/** First 8 … last 6. Short values are returned unchanged. */
export function truncateHash(value: string, head = 8, tail = 6): string {
  return value.length > head + tail + 1 ? `${value.slice(0, head)}…${value.slice(-tail)}` : value;
}

type HashTextProps = {
  value: string;
  className?: string;
  /** Always show the whole value (e.g. certificate IDs on the certificate itself). */
  full?: boolean;
  /** Hide the Copy / Show full controls (the value itself stays selectable). */
  bare?: boolean;
};

const CONTROL = "inline-flex min-h-8 items-center gap-1 rounded-control px-1.5 text-xs font-medium text-violet hover:bg-subtle";

/**
 * A real hash, address or tx ID in Geist Mono. Truncated by default with Copy and "Show full";
 * Copy always copies the full value, and screen readers always get the full value.
 */
export function HashText({ value, className = "", full = false, bare = false }: HashTextProps): JSX.Element {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");
  const short = truncateHash(value);
  const truncatable = short !== value;
  const showFull = full || expanded || !truncatable;

  useEffect(() => {
    if (copied === "idle") return;
    const id = window.setTimeout(() => setCopied("idle"), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <span className={`inline-flex max-w-full flex-wrap items-center gap-x-1 gap-y-0.5 align-middle ${className}`}>
      {showFull ? (
        <span className="min-w-0 font-mono break-all">{value}</span>
      ) : (
        <span className="font-mono" title={value}>
          <span aria-hidden="true">{short}</span>
          <span className="sr-only">{value}</span>
        </span>
      )}
      {!bare && (
        <span className="inline-flex items-center">
          <button type="button" onClick={() => void copy()} className={CONTROL}>
            {copied === "copied" ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
            <span aria-live="polite">{copied === "copied" ? "Copied" : copied === "failed" ? "Copy failed" : "Copy"}</span>
          </button>
          {!full && truncatable && (
            <button type="button" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} className={CONTROL}>
              {expanded ? "Show less" : "Show full"}
            </button>
          )}
        </span>
      )}
    </span>
  );
}
