import { useState } from "react";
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

  const box: React.CSSProperties = {
    border: "1px solid #d0d5dd", borderRadius: 8, padding: 16, margin: 16,
    fontFamily: "system-ui, sans-serif", maxWidth: 720,
  };
  const mono: React.CSSProperties = { fontFamily: "ui-monospace, monospace", wordBreak: "break-all" };

  return (
    <section style={box}>
      <h2 style={{ marginTop: 0 }}>Credora · Stage 3 hybrid-signing check (temporary)</h2>

      {!address ? (
        <button onClick={onConnect} disabled={busy}>
          {step === "connecting" ? "Waiting for QoreX…" : "Connect QoreX"}
        </button>
      ) : (
        <div>
          <p>Address: <span style={mono}>{address}</span></p>
          <p>Balance: {balance === null ? "…" : `${balance} QOR`}</p>
          <p>
            ML-DSA-87 key:{" "}
            {pqc === null ? "…" : pqc.registered
              ? `registered (${pqc.publicKeyBytes ?? "?"} bytes)`
              : "NOT registered. Register it in QoreX before sending."}
          </p>
          <button onClick={onSend} disabled={busy}>
            {step === "signing" ? "Approve in QoreX…" : step === "confirming" ? "Confirming on chain…" : "Send hybrid-signed test transaction"}
          </button>
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <input
          value={inspectHash}
          onChange={(e) => setInspectHash(e.target.value)}
          placeholder="…or paste any tx hash to inspect"
          style={{ width: "70%" }}
        />{" "}
        <button onClick={onInspect} disabled={busy}>Inspect</button>
      </div>

      {error && <p style={{ color: "#b42318" }}>Error: {error}</p>}

      {broadcast && (
        <p>
          Broadcast: code {broadcast.code} · shield <strong>{broadcast.shield ?? "n/a"}</strong>
          {broadcast.shield === "downgraded" && (
            <strong style={{ color: "#b42318" }}> ⚠ downgraded: not post-quantum protected</strong>
          )}
        </p>
      )}

      {evidence && (
        <div style={{ background: "#f9fafb", padding: 12, borderRadius: 6 }}>
          <p><strong>{evidence.chainVerified ? "✅ Chain verified the hybrid signature" : "❌ Hybrid verification not confirmed"}</strong></p>
          <p>Tx hash: <span style={mono}>{evidence.txHash}</span></p>
          <p>Result code: {evidence.code} · Block height: {evidence.height}</p>
          <p>Memo: <span style={mono}>{evidence.memo}</span></p>
          <p>Classical (secp256k1) signature: {evidence.classicalSigBytes} bytes</p>
          <p>PQCHybridSignature extension: {evidence.pqcAlgorithm === null ? "missing" : `algorithm ${evidence.pqcAlgorithm}, ${evidence.pqcSigBytes} bytes`}</p>
          <p>pqc_hybrid_verify event status: <strong>{evidence.verifyStatus ?? "not found"}</strong></p>
          <p>Check it yourself: search the hash on <a href={EXPLORER_URL} target="_blank" rel="noreferrer">explore.qore.network</a> (Testnet).</p>
        </div>
      )}
    </section>
  );
}