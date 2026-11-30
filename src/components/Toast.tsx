import { AlertIcon, CheckIcon, CrossIcon } from "./Icons.js";

type ToastProps = {
  tone: "success" | "error";
  message: string;
  onDismiss: () => void;
};

export function Toast({ tone, message, onDismiss }: ToastProps): JSX.Element {
  const success = tone === "success";
  return (
    <div
      role={success ? "status" : "alert"}
      className={`fixed bottom-4 left-1/2 z-50 flex w-[min(92vw,28rem)] -translate-x-1/2 items-start gap-3 rounded-panel border bg-surface px-4 py-3 shadow-popover ${
        success ? "border-verified" : "border-revoked"
      }`}
    >
      <span className={`mt-0.5 ${success ? "text-verified" : "text-revoked"}`}>
        {success ? <CheckIcon /> : <AlertIcon />}
      </span>
      <p className="flex-1 text-sm">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="-m-1 inline-flex size-8 items-center justify-center rounded-control text-secondary hover:bg-ink/5"
        aria-label="Dismiss"
      >
        <CrossIcon size={14} />
      </button>
    </div>
  );
}
