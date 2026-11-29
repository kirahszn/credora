import { Button } from "../components/Button.js";
import { AlertIcon } from "../components/Icons.js";
import { Spinner } from "../components/Spinner.js";

export function Loading({ label }: { label: string }): JSX.Element {
  return (
    <div className="flex items-center gap-3 py-8 text-ink-muted">
      <Spinner label={label} />
      <span aria-hidden="true">{label}</span>
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }): JSX.Element {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-panel border border-seal-red/50 bg-surface px-5 py-4">
      <p className="flex items-start gap-2">
        <AlertIcon className="mt-1 shrink-0 text-seal-red" />
        <span>{message}</span>
      </p>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
