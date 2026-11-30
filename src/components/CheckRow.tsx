import type { ReactNode } from "react";

import { AlertIcon, CheckIcon, ClockIcon, CrossIcon } from "./Icons.js";

export type CheckStatus = "pass" | "fail" | "pending" | "unknown";

const STATUS = {
  pass: { word: "Passed", className: "bg-seal-green text-surface", Icon: CheckIcon },
  fail: { word: "Failed", className: "bg-seal-red text-surface", Icon: CrossIcon },
  pending: { word: "Checking", className: "border border-ochre text-ochre", Icon: ClockIcon },
  unknown: { word: "Couldn't check", className: "border border-ochre text-ochre", Icon: AlertIcon },
} as const;

type CheckRowProps = {
  status: CheckStatus;
  label: string;
  /** One line of plain English explaining the result. */
  explanation: string;
  /** Optional evidence shown under the explanation. */
  children?: ReactNode;
};

export function CheckRow({ status, label, explanation, children }: CheckRowProps): JSX.Element {
  const { word, className, Icon } = STATUS[status];
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className={`mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-control ${className}`}>
        <Icon size={14} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">
          {label}
          <span className="sr-only">: {word}</span>
        </span>
        <span className="block text-sm text-ink-muted">
          {status === "unknown" && <span className="font-medium text-ochre">Couldn't check. </span>}
          {explanation}
        </span>
        {children}
      </span>
    </li>
  );
}
