import { AlertIcon, CrossIcon } from "../components/Icons.js";
import { useWallet } from "../state/wallet.js";

/** Banner under the top bar for wallet problems (QoreX missing, request declined, network). */
export function WalletNotice(): JSX.Element | null {
  const { error, clearError } = useWallet();
  if (!error) return null;

  return (
    <div role="alert" className="border-b border-seal-red/40 bg-surface">
      <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-3 sm:px-6">
        <AlertIcon className="mt-1 shrink-0 text-seal-red" />
        <p className="flex-1 text-sm">{error.message}</p>
        <button
          type="button"
          onClick={clearError}
          aria-label="Dismiss"
          className="-m-1 inline-flex size-8 items-center justify-center rounded-control text-ink-muted hover:bg-ink/5"
        >
          <CrossIcon size={14} />
        </button>
      </div>
    </div>
  );
}
