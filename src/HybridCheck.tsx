import { useState } from "react";

import { Button } from "./components/Button.js";
import { HashText } from "./components/HashText.js";
import { AlertIcon, CheckIcon, CrossIcon } from "./components/Icons.js";
import { Panel } from "./components/Panel.js";
import { TextField } from "./components/TextField.js";
import {
  connectQorex,
  fetchHybridEvidence,
  getPqcKeyStatus,
  getQorBalance,
  sendHybridMemoTx,
  EXPLORER_URL,
  type BroadcastResult,
  type HybridEvidence,
  type PqcStatus,
} from "./lib/qorechain.js";

type Step = "idle" | "connecting" | "signing" | "confirming" | "done";

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function HybridCheck(): JSX.Element {
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [pqc, setPqc] = useState<PqcStatus | null>(null);
  const [step, setStep] = useState<Step>("idle");
  const [broadcast, setBroadcast] = useState<BroadcastResult | null>(null);
  const [evidence, setEvidence] = useState<HybridEvidence | null>(null);
  const [inspectHash, setInspectHash] = useState("");
  const [error, setError] = useState<string | null>(null);
  const busy = step === "connecting" || step === "signing" || step === "confirming";

  async function refresh(addr: string): Promise<void> {
    const [b, p] = await Promise.all([getQorBalance(addr), getPqcKeyStatus(addr)]);
    setBalance(b);
    setPqc(p);
  }

  async function onConnect(): Promise<void> {
    setError(null);
    setStep("connecting");
    try {
      const addr = await connectQorex();
      setAddress(addr);
      await refresh(addr);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setStep("idle");
    }
  }

  async function onSend(): Promise<void> {
    if (!address) return;
    setError(null);
    setBroadcast(null);
    setEvidence(null);
    setStep("signing");
    try {
      const res = await sendHybridMemoTx(address, `credora:v1:hello:${new Date().toISOString()}`);
      setBroadcast(res);
      if (res.code !== 0) throw new Error(`The chain rejected the transaction (code ${res.code}).`);
      setStep("confirming");
      setEvidence(await fetchHybridEvidence(res.txHash));
      setStep("done");
      await refresh(address);
    } catch (e) {
      setError(errorText(e));
      setStep("idle");
    }
  }

  async function onInspect(): Promise<void> {
    const hash = inspectHash.trim();
    if (!hash) return;
    setError(null);
    setEvidence(null);
    setStep("confirming");
    try {
      setEvidence(await fetchHybridEvidence(hash, 3));
      setStep("done");
    } catch (e) {
      setError(errorText(e));
      setStep("idle");
    }
  }

  const sendLabel =
    step === "signing" ? "Approve in QoreX" : step === "confirming" ? "Confirming on chain" : "Send hybrid-signed test transaction";

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold sm:text-3xl">Hybrid-signing check</h1>
        <p className="text-ink-muted">Developer tool from Stage 3: send or inspect a hybrid-signed transaction.</p>
      </div>

      <Panel>
        {!address ? (
          <Button onClick={() => void onConnect()} loading={step === "connecting"} disabled={busy}>
            {step === "connecting" ? "Waiting for QoreX" : "Connect QoreX"}
          </Button>
        ) : (
          <div className="flex flex-col gap-4">
            <dl className="flex flex-col gap-2">
              <div className="flex flex-col gap-0.5">
                <dt className="text-sm text-ink-muted">Address</dt>
                <dd>
                  <HashText value={address} className="text-sm" />
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-sm text-ink-muted">Balance</dt>
                <dd>{balance === null ? "Loading" : `${balance} QOR`}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-sm text-ink-muted">ML-DSA-87 key</dt>
                <dd>
                  {pqc === null
                    ? "Loading"
                    : pqc.registered
                      ? `Registered (${pqc.publicKeyBytes ?? "?"} bytes)`
                      : "Not registered. Register it in QoreX before sending."}
                </dd>
              </div>
            </dl>
            <div>
              <Button onClick={() => void onSend()} loading={step === "signing" || step === "confirming"} disabled={busy}>
                {sendLabel}
              </Button>
            </div>
          </div>
        )}
      </Panel>

      <Panel>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <TextField
              label="Inspect a transaction"
              optional
              value={inspectHash}
              onChange={(e) => setInspectHash(e.target.value)}
              placeholder="Paste any tx hash"
              spellCheck={false}
              className="font-mono"
            />
          </div>
          <Button variant="secondary" onClick={() => void onInspect()} disabled={busy}>
            Inspect
          </Button>
        </div>
      </Panel>

      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-panel border border-seal-red/50 bg-surface px-4 py-3">
          <AlertIcon className="mt-1 shrink-0 text-seal-red" />
          <span>{error}</span>
        </p>
      )}

      {broadcast && (
        <p className="text-sm">
          Broadcast: code {broadcast.code}, shield <strong>{broadcast.shield ?? "n/a"}</strong>
          {broadcast.shield === "downgraded" && (
            <strong className="text-seal-red"> Downgraded: not post-quantum protected</strong>
          )}
        </p>
      )}

      {evidence && (
        <Panel>
          <p className={`flex items-center gap-2 font-semibold ${evidence.chainVerified ? "text-seal-green" : "text-seal-red"}`}>
            {evidence.chainVerified ? <CheckIcon /> : <CrossIcon />}
            {evidence.chainVerified ? "Chain verified the hybrid signature" : "Hybrid verification not confirmed"}
          </p>
          <dl className="mt-3 flex flex-col gap-2 text-sm">
            <div>
              <dt className="text-ink-muted">Tx hash</dt>
              <dd>
                <HashText value={evidence.txHash} />
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Result</dt>
              <dd>
                Code {evidence.code}, block height {evidence.height}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Memo</dt>
              <dd className="break-all">{evidence.memo}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">Classical (secp256k1) signature</dt>
              <dd>{evidence.classicalSigBytes} bytes</dd>
            </div>
            <div>
              <dt className="text-ink-muted">PQCHybridSignature extension</dt>
              <dd>
                {evidence.pqcAlgorithm === null
                  ? "Missing"
                  : `Algorithm ${evidence.pqcAlgorithm}, ${evidence.pqcSigBytes} bytes`}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">pqc_hybrid_verify status</dt>
              <dd className="font-semibold">{evidence.verifyStatus ?? "not found"}</dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-ink-muted">
            Check it yourself: search the hash on{" "}
            <a href={EXPLORER_URL} target="_blank" rel="noreferrer">
              explore.qore.network
            </a>{" "}
            (testnet).
          </p>
        </Panel>
      )}
    </div>
  );
}