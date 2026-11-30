import { useMemo, useState } from "react";

import { createClient, type QoreChainClient } from "@qorechain/sdk";

import { Button } from "./components/Button.js";
import { CONTROL_CLASSES } from "./components/Field.js";
import { Panel } from "./components/Panel.js";

// Endpoints come from Vite env vars (VITE_-prefixed), with localhost defaults so
// the app runs out of the box against a local node. Override in `.env`.
const REST_URL = import.meta.env.VITE_QORE_REST_URL ?? "/lcd";
const EVM_RPC_URL =
  import.meta.env.VITE_QORE_EVM_RPC_URL ?? "http://localhost:8545";

interface Balance {
  denom: string;
  amount: string;
}

export function App(): JSX.Element {
  // One client for the app's lifetime.
  const client: QoreChainClient = useMemo(
    () =>
      createClient({
        network: "testnet",
        endpoints: { rest: REST_URL, evmRpc: EVM_RPC_URL },
      }),
    [],
  );

  const [address, setAddress] = useState("");
  const [balances, setBalances] = useState<Balance[] | null>(null);
  const [tokenomics, setTokenomics] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadBalance(): Promise<void> {
    setError(null);
    setBalances(null);
    if (!address.trim()) {
      setError("Enter an address first.");
      return;
    }
    setLoading(true);
    try {
      const res = await client.rest.getAllBalances(address.trim());
      setBalances(res.balances as Balance[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function loadTokenomics(): Promise<void> {
    setError(null);
    setTokenomics(null);
    setLoading(true);
    try {
      const overview = await client.qor.getTokenomicsOverview();
      setTokenomics(JSON.stringify(overview, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold sm:text-3xl">QoreChain network starter</h1>
        <p className="text-ink-muted">
          Network <code className="font-mono">{client.network.name}</code> (
          <code className="font-mono">{client.network.chainId ?? "n/a"}</code>), REST{" "}
          <code className="font-mono">{REST_URL}</code>
        </p>
      </div>

      <Panel title="Native balance">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="qor1…"
            className={`${CONTROL_CLASSES} font-mono sm:flex-1`}
            aria-label="QoreChain address"
          />
          <Button onClick={() => void loadBalance()} disabled={loading}>
            Get balance
          </Button>
        </div>
        {balances && (
          <ul className="mt-3 flex flex-col gap-1">
            {balances.length === 0 && <li className="text-ink-muted">No balances</li>}
            {balances.map((b) => (
              <li key={b.denom} className="break-all font-mono text-sm">
                {b.amount} {b.denom}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Tokenomics overview">
        <Button variant="secondary" onClick={() => void loadTokenomics()} disabled={loading}>
          Read qor_getTokenomicsOverview
        </Button>
        {tokenomics && (
          <pre className="mt-3 max-h-96 overflow-auto rounded-control border border-line bg-paper p-4 font-mono text-sm">
            {tokenomics}
          </pre>
        )}
      </Panel>

      {error && (
        <p role="alert" className="rounded-panel border border-seal-red/50 bg-surface px-4 py-3 text-seal-red">
          {error}
        </p>
      )}
    </div>
  );
}
