/** Shared workspace building blocks: page header, tabs, record table, definition rows. */
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router";

import { buttonClasses } from "../components/Button.js";

/* ---------- Page header ---------- */

export function PageHeader({
  title,
  description,
  actions,
  meta,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Small line under the title (status, dates). */
  meta?: ReactNode;
}): JSX.Element {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="text-2xl font-semibold break-words sm:text-[1.75rem]">{title}</h1>
        {meta && <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">{meta}</div>}
        {description && <p className="text-secondary">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-col gap-2 sm:flex-row [&>*]:w-full sm:[&>*]:w-auto">{actions}</div>}
    </div>
  );
}

/* ---------- Tabs (WAI-ARIA tabs, arrow keys move between them) ---------- */

export type TabItem<K extends string> = { key: K; label: string; count?: number };

export function Tabs<K extends string>({
  items,
  value,
  onChange,
  label,
  children,
}: {
  items: TabItem<K>[];
  value: K;
  onChange: (key: K) => void;
  label: string;
  children: ReactNode;
}): JSX.Element {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number): void {
    const last = items.length - 1;
    const next =
      e.key === "ArrowRight" ? (index === last ? 0 : index + 1) : e.key === "ArrowLeft" ? (index === 0 ? last : index - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (next === null) return;
    e.preventDefault();
    const item = items[next];
    if (!item) return;
    onChange(item.key);
    refs.current[next]?.focus();
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-line">
        {items.map((item, i) => {
          const selected = item.key === value;
          return (
            <button
              key={item.key}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${item.key}`}
              aria-selected={selected}
              aria-controls={`${id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.key)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`-mb-px inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium whitespace-nowrap ${
                selected ? "border-violet text-violet" : "border-transparent text-secondary hover:text-ink"
              }`}
            >
              {item.label}
              {item.count !== undefined && (
                <span
                  className={`rounded-full px-2 text-xs font-semibold ${selected ? "bg-violet-tint text-violet" : "bg-subtle text-secondary"}`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${value}`}>
        {children}
      </div>
    </div>
  );
}

/* ---------- Record table: a table on desktop, bordered stacked rows on phones ---------- */

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Hide the label on phones (e.g. for the title, which leads the row). */
  phoneLabel?: boolean;
  className?: string;
};

export function RecordTable<T>({
  rows,
  columns,
  rowKey,
  action,
  caption,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  action: (row: T) => { label: string; to: string; primary?: boolean; ariaLabel: string };
  caption: string;
}): JSX.Element {
  return (
    <>
      <div className="hidden overflow-hidden rounded-panel border border-line bg-surface md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-subtle text-xs text-secondary">
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className="px-4 py-3 font-medium">
                  {c.header}
                </th>
              ))}
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Action</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => {
              const a = action(row);
              return (
                <tr key={rowKey(row)} className="hover:bg-canvas">
                  {columns.map((c) => (
                    <td key={c.key} className={`px-4 py-3 align-middle ${c.className ?? ""}`}>
                      {c.cell(row)}
                    </td>
                  ))}
                  <td className="px-4 py-3 text-right">
                    <Link to={a.to} aria-label={a.ariaLabel} className={buttonClasses(a.primary ? "primary" : "secondary", "min-h-9 px-3")}>
                      {a.label}
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-2 md:hidden">
        {rows.map((row) => {
          const a = action(row);
          return (
            <li key={rowKey(row)} className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-4">
              <dl className="flex flex-col gap-2">
                {columns.map((c) => (
                  <div key={c.key} className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    {c.phoneLabel !== false && <dt className="text-xs text-secondary">{c.header}</dt>}
                    <dd className={`min-w-0 text-sm ${c.phoneLabel === false ? "w-full" : "text-right"}`}>{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
              <Link to={a.to} aria-label={a.ariaLabel} className={buttonClasses(a.primary ? "primary" : "secondary", "w-full")}>
                {a.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/* ---------- Definition list rows ---------- */

export function DefRow({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-sm text-secondary">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/** A quiet empty state inside a tab or section. */
export function QuietEmpty({ title, body, action }: { title: string; body: string; action?: ReactNode }): JSX.Element {
  return (
    <div className="flex flex-col items-start gap-2 rounded-panel border border-dashed border-line-strong bg-surface px-6 py-8">
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-secondary">{body}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
