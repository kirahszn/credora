import { AddressChip } from "../components/AddressChip.js";
import { Button } from "../components/Button.js";
import { AlertIcon, CheckIcon } from "../components/Icons.js";
import { Spinner } from "../components/Spinner.js";
import { useWallet } from "../state/wallet.js";

function KeyStatus(): JSX.Element | null {
  const { pqc, loading } = useWallet();
  if (!pqc) {
    return loading ? <Spinner size={14} label="Checking key status" className="text-ink-muted" /> : null;
  }
  return pqc.registered ? (
    <span className="inline-flex items-center gap-1 text-sm text-seal-green">
      <CheckIcon size={14} />
      Post-quantum key registered
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-sm text-ochre">
      <AlertIcon size={14} />
      Key not registered
    </span>
  );
}

export function WalletControls({ stacked = false }: { stacked?: boolean }): JSX.Element {
  const { address, loading, connect, disconnect } = useWallet();

  if (!address) {
    return (
      <Button onClick={() => void connect()} loading={loading} className={stacked ? "w-full" : ""}>
        {loading ? "Waiting for QoreX" : "Connect QoreX"}
      </Button>
    );
  }

  return (
    <div className={stacked ? "flex flex-col items-start gap-2" : "flex items-center gap-3"}>
      <div className={stacked ? "flex flex-col items-start gap-1" : "flex flex-col items-end gap-0.5"}>
        <AddressChip address={address} />
        <KeyStatus />
      </div>
      <Button variant="ghost" onClick={disconnect} className="min-h-9 px-3 text-sm">
        Disconnect
      </Button>
    </div>
  );
}
