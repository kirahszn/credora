import type { ReactNode } from "react";

import { AlertIcon } from "./Icons.js";

/** Shared classes for text inputs, selects, text areas and date fields. */
export const CONTROL_CLASSES =
  "w-full min-h-11 rounded-control border border-field-border bg-surface px-3 py-2 text-base text-ink placeholder:text-muted hover:border-field-border-hover aria-[invalid=true]:border-revoked disabled:bg-subtle disabled:text-secondary";

export type FieldMessages = { hint?: string; error?: string };

export function describedBy(id: string, { hint, error }: FieldMessages): string | undefined {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

type FieldShellProps = FieldMessages & {
  id: string;
  label: string;
  optional?: boolean;
  children: ReactNode;
};

export function FieldShell({ id, label, hint, error, optional, children }: FieldShellProps): JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {optional && <span className="font-normal text-secondary"> (optional)</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-secondary">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm text-revoked">
          <AlertIcon className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
