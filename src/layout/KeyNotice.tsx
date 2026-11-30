import { AlertIcon } from "../components/Icons.js";
import { useWallet } from "../state/wallet.js";

/** Explains what to do when the connected account has no ML-DSA-87 key on chain yet. */
export function KeyNotice(): JSX.Element | null {
  const { pqc } = useWallet();
  if (!pqc || pqc.registered) return null;

  return (
    <div className="flex items-start gap-3 rounded-panel border border-pending/50 bg-surface px-4 py-3">
      <AlertIcon className="mt-1 shrink-0 text-pending" />
      <p className="text-sm">
        <span className="font-medium">Your post-quantum key isn't registered yet.</span> QoreX registers it with your
        first transaction, or you can register it from the{" "}
        <a href="https://dashboard.qorechain.io" target="_blank" rel="noreferrer">
          QoreChain dashboard
        </a>
        . Until then, signatures from this
        account can't be checked as post-quantum.
      </p>
    </div>
  );
}
