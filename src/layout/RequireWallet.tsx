import type { ReactNode } from "react";

import { Button } from "../components/Button.js";
import { SealMark } from "../components/SealMark.js";
import { useWallet } from "../state/wallet.js";
import { SLOW_CONNECT_HINT } from "./WalletNotice.js";

type RequireWalletProps = {
  /** Sentence explaining why this page needs a wallet. */
  reason: string;
  children: ReactNode;
};

/** Shows `children` once a wallet is connected; otherwise a centred "Connect QoreX to continue" panel. */
export function RequireWallet({ reason, children }: RequireWalletProps): JSX.Element {
  const { address, loading, slowConnect, connect } = useWallet();
  if (address) return <>{children}</>;

  return (
    <div className="flex justify-center py-6 sm:py-10">
      <section
        aria-labelledby="connect-heading"
        className="flex w-full max-w-md flex-col items-center gap-4 rounded-panel border border-line bg-surface px-6 py-10 text-center sm:px-10"
      >
        <SealMark size={40} />
        <h2 id="connect-heading" className="text-xl font-semibold">
          Connect QoreX to continue
        </h2>
        <p className="text-secondary">{reason}</p>
        <Button onClick={() => void connect()} loading={loading} className="w-full sm:w-auto">
          {loading ? "Waiting for QoreX" : "Connect QoreX"}
        </Button>
        {slowConnect && (
          <p role="status" className="text-sm text-pending">
            {SLOW_CONNECT_HINT}
          </p>
        )}
      </section>
    </div>
  );
}
