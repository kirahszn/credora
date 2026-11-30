/** Shared dashboard pieces for /credentials and /inbox: header, real-count summary, filter chips. */
import type { ReactNode } from "react";

import type { Claim, ClaimStatus } from "../lib/claimRules.js";

export function PageHeader({ title, description, action }: { title: string; description: string; action?: ReactNode }): JSX.Element {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
        <p className="text-ink-muted">{description}</p>
      </div>
      {action && <div className="shrink-0 [&>*]:w-full sm:[&>*]:w-auto">{action}</div>}
    </div>
  );
}

export type ClaimFilter = "all" | "pending" | "issued" | "rejected" | "revoked";

const FILTER_STATUS: Record<Exclude<ClaimFilter, "all">, ClaimStatus> = {
  pending: "pending",
  issued: "approved",
  rejected: "rejected",
  revoked: "revoked",
};

const LABELS: Record<ClaimFilter, string> = {
  all: "All",
  pending: "Pending",
  issued: "Issued",
  rejected: "Rejected",
  revoked: "Revoked",
};

export function countByFilter(claims: Claim[]): Record<ClaimFilter, number> {
  const count = (s: ClaimStatus): number => claims.filter((c) => c.status === s).length;
  return {
    all: claims.length,
    pending: count("pending"),
    issued: count("approved"),
    rejected: count("rejected"),
    revoked: count("revoked"),
  };
}

export function applyFilter(claims: Claim[], filter: ClaimFilter): Claim[] {
  return filter === "all" ? claims : claims.filter((c) => c.status === FILTER_STATUS[filter]);
}

/** Separate stat items (no middle dots), from the data actually loaded. */
export function StatSummary({ counts }: { counts: Record<ClaimFilter, number> }): JSX.Element {
  const items: ClaimFilter[] = ["pending", "issued", "rejected", "revoked"];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((key) => (
        <div key={key} className="rounded-panel border border-line bg-surface px-4 py-3">
          <dt className="text-sm text-ink-muted">{LABELS[key]}</dt>
          <dd className="text-2xl font-semibold">{counts[key]}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FilterChips({
  value,
  counts,
  onChange,
  label,
}: {
  value: ClaimFilter;
  counts: Record<ClaimFilter, number>;
  onChange: (filter: ClaimFilter) => void;
  label: string;
}): JSX.Element {
  const filters: ClaimFilter[] = ["all", "pending", "issued", "rejected", "revoked"];
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {filters.map((f) => {
        const active = f === value;
        return (
          <button
            key={f}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(f)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm ${
              active
                ? "border-intaglio bg-intaglio font-medium text-paper"
                : "border-line-strong bg-transparent text-ink hover:border-line-strong-hover hover:bg-surface-raised"
            }`}
          >
            {LABELS[f]}
            <span className={active ? "text-paper" : "text-ink-muted"}>{counts[f]}</span>
          </button>
        );
      })}
    </div>
  );
}
