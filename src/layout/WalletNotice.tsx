import { useEffect } from "react";

import { AlertIcon, ClockIcon, CrossIcon } from "../components/Icons.js";
import { Toast } from "../components/Toast.js";
import { useWallet } from "../state/wallet.js";

export const SLOW_CONNECT_HINT = "Still waiting for QoreX — click the QoreX icon in your toolbar to approve or unlock.";

/**
 * Under the top bar: wallet problems (QoreX missing, locked, declined, not responding, network),
 * the "still waiting for QoreX" hint while connecting, and the account-switch toast.
 */
export function WalletNotice(): JSX.Element | null {
  const { error, clearError, slowConnect, notice, clearNotice } = useWallet();

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(clearNotice, 4000);
    return () => window.clearTimeout(id);
  }, [notice, clearNotice]);

  return (
    <>
      {slowConnect && (
        <div role="status" className="border-b border-pending/40 bg-surface">
          <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-3 sm:px-6">
            <ClockIcon className="mt-1 shrink-0 text-pending" />
            <p className="flex-1 text-sm">{SLOW_CONNECT_HINT}</p>
          </div>
        </div>
      )}
      {error && (
        <div role="alert" className="border-b border-revoked/40 bg-surface">
          <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-3 sm:px-6">
            <AlertIcon className="mt-1 shrink-0 text-revoked" />
            <p className="flex-1 text-sm">{error.message}</p>
            <button
              type="button"
              onClick={clearError}
              aria-label="Dismiss"
              className="-m-1 inline-flex size-8 items-center justify-center rounded-control text-secondary hover:bg-ink/5"
            >
              <CrossIcon size={14} />
            </button>
          </div>
        </div>
      )}
      {notice && <Toast tone="success" message={notice} onDismiss={clearNotice} />}
    </>
  );
}
