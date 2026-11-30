import { CheckIcon, CrossIcon } from "./Icons.js";
import { Spinner } from "./Spinner.js";

export type StepStatus = "upcoming" | "current" | "done" | "failed";

export type ProgressStep = { label: string; status: StepStatus };

const WORD: Record<StepStatus, string> = {
  upcoming: "Not started",
  current: "In progress",
  done: "Done",
  failed: "Failed",
};

/** Numbered progress list; each step shows an icon and a word, never colour alone. */
export function StepProgress({ steps }: { steps: ProgressStep[] }): JSX.Element {
  const current = steps.find((s) => s.status === "current");
  return (
    <div>
      <ol className="flex flex-col gap-2">
        {steps.map((step, i) => (
          <li key={step.label} className="flex items-center gap-3">
            <span
              className={`inline-flex size-7 shrink-0 items-center justify-center rounded-control text-sm font-medium ${
                step.status === "done"
                  ? "border border-verified/30 bg-verified-tint text-verified"
                  : step.status === "failed"
                    ? "border border-revoked/30 bg-revoked-tint text-revoked"
                    : step.status === "current"
                      ? "border border-violet bg-violet-tint text-violet"
                      : "border border-line-strong text-secondary"
              }`}
            >
              {step.status === "done" ? (
                <CheckIcon size={14} />
              ) : step.status === "failed" ? (
                <CrossIcon size={14} />
              ) : step.status === "current" ? (
                <Spinner size={14} />
              ) : (
                i + 1
              )}
            </span>
            <span className={step.status === "upcoming" ? "text-secondary" : "font-medium"}>
              {step.label}
              <span className="sr-only">: {WORD[step.status]}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite">
        {current ? `${current.label}…` : ""}
      </p>
    </div>
  );
}
