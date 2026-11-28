import { CheckIcon, ClockIcon, CrossIcon } from "./Icons.js";

export type CheckStatus = "pass" | "fail" | "pending";

const STATUS = {
  pass: { word: "Passed", className: "bg-seal-green text-surface", Icon: CheckIcon },
  fail: { word: "Failed", className: "bg-seal-red text-surface", Icon: CrossIcon },
  pending: { word: "Checking", className: "border border-ochre text-ochre", Icon: ClockIcon },
} as const;

type CheckRowProps = {
  status: CheckStatus;
  label: string;
  /** One line of plain English explaining the result. */
  explanation: string;
};

export function CheckRow({ status, label, explanation }: CheckRowProps): JSX.Element {
  const { word, className, Icon } = STATUS[status];
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className={`mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-control ${className}`}>
        <Icon size={14} />
      </span>
      <span className="min-w-0">
        <span className="block font-medium">
          {label}
          <span className="sr-only">: {word}</span>
        </span>
        <span className="block text-sm text-ink-muted">{explanation}</span>
      </span>
    </li>
  );
}
