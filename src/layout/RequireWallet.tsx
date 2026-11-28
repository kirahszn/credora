import type { ReactNode } from "react";

import { Button } from "../components/Button.js";
import { EmptyState } from "../components/EmptyState.js";
import { useWallet } from "../state/wallet.js";

type RequireWalletProps = {
  /** Sentence explaining why this page needs a wallet. */
  reason: string;
  children: ReactNode;
};

export function RequireWallet({ reason, children }: RequireWalletProps): JSX.Element {
  const { address, loading, connect } = useWallet();
  if (address) return <>{children}</>;

  return (
    <EmptyState
      title="Connect your wallet"
      description={reason}
      action={
        <Button onClick={() => void connect()} loading={loading}>
          {loading ? "Waiting for QoreX" : "Connect QoreX"}
        </Button>
      }
    />
  );
}
