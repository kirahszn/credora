/// <reference types="vite/client" />
// (The reference lets tests, type-checked without Vite's types, import this file.)
import {
  getQorexNative,
  hasCapability,
  qorexSignAndBroadcast,
} from "@qorechain/qorex-types";

import { AccountMismatchError, QorexSignError } from "./qorexErrors.js";
import { retrySessionStepOnce, runQorex, withTimeout } from "./qorexQueue.js";

/** How long the quiet account check waits for getKey before giving up its place in the queue. */
const QUIET_GETKEY_TIMEOUT_MS = 5000;

export const CHAIN_ID = "qorechain-diana";
export const REST_URL: string = import.meta.env.VITE_QORE_REST_URL || "/lcd";
export const EXPLORER_URL = "https://explore.qore.network";
export const MLDSA87_SIGNATURE_BYTES = 4627;

/* ---------- Tiny protobuf writer: only what MsgSend needs ---------- */
function varint(value: number): number[] {
  const out: number[] = [];
  let n = value;
  while (n > 0x7f) {
    out.push((n & 0x7f) | 0x80);
    n = Math.floor(n / 128);
  }
  out.push(n);
  return out;
}

function field(fieldNumber: number, bytes: number[]): number[] {
  return [(fieldNumber << 3) | 2, ...varint(bytes.length), ...bytes];
}

function utf8(text: string): number[] {
  return Array.from(new TextEncoder().encode(text));
}

/** cosmos.bank.v1beta1.MsgSend: from=1, to=2, amount=3 (Coin: denom=1, amount=2) */
export function encodeMsgSend(from: string, to: string, amountUqor: string): number[] {
  if (!/^\d+$/.test(amountUqor) || amountUqor === "0") {
    throw new Error("Amount must be a positive whole number of uqor.");
  }
  const coin = [...field(1, utf8("uqor")), ...field(2, utf8(amountUqor))];
  return [...field(1, utf8(from)), ...field(2, utf8(to)), ...field(3, coin)];
}

export function base64ByteLength(b64: string): number {
  const clean = b64.replace(/\s/g, "");
  const padding = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
  return Math.floor((clean.length * 3) / 4) - padding;
}

/* ---------- Wallet ---------- */
export async function connectQorex(): Promise<string> {
  const native = getQorexNative();
  if (!native) {
    throw new Error("QoreX was not detected. Install or unlock the QoreX extension, then refresh this page.");
  }
  if (!hasCapability(native, "signAndBroadcast")) {
    throw new Error("This QoreX version can't sign QoreChain transactions. Please update QoreX.");
  }
  // enable + getKey hold one place in the QoreX queue; retried once if the channel dropped or
  // QoreX still had another request open.
  const key = await retrySessionStepOnce(() =>
    runQorex(async () => {
      await native.enable(CHAIN_ID);
      return native.getKey(CHAIN_ID);
    }),
  );
  if (!key?.bech32Address) throw new Error("QoreX did not return an address.");
  return key.bech32Address;
}

/* ---------- Chain reads (through the /lcd proxy) ---------- */
export async function getQorBalance(address: string): Promise<number> {
  const res = await fetch(`${REST_URL}/cosmos/bank/v1beta1/balances/${address}`);
  if (!res.ok) throw new Error(`Balance request failed (${res.status}).`);
  const body = (await res.json()) as { balances?: { denom: string; amount: string }[] };
  const uqor = body.balances?.find((b) => b.denom === "uqor")?.amount ?? "0";
  return Number(uqor) / 1_000_000;
}

export type PqcStatus = { registered: boolean; publicKeyBytes: number | null };

export async function getPqcKeyStatus(address: string): Promise<PqcStatus> {
  const res = await fetch(`${REST_URL}/qorechain/pqc/v1/account/${address}`);
  if (!res.ok) throw new Error(`Key status request failed (${res.status}).`);
  const body = (await res.json()) as { found?: boolean; account?: Record<string, unknown> | null };
  if (!body.found || !body.account) return { registered: false, publicKeyBytes: null };
  // Diagnostic only: the longest string field should be the base64 ML-DSA-87 public key.
  const longest = Object.values(body.account)
    .filter((v): v is string => typeof v === "string")
    .sort((a, b) => b.length - a.length)[0];
  return { registered: true, publicKeyBytes: longest ? base64ByteLength(longest) : null };
}

/* ---------- Hybrid-signed transaction ---------- */
export type BroadcastResult = {
  txHash: string;
  code: number;
  height?: number | string;
  shield?: string;
};

export async function sendHybridMemoTx(address: string, memo: string): Promise<BroadcastResult> {
  if (new TextEncoder().encode(memo).length > 256) throw new Error("Memo is longer than 256 bytes.");
  const result = await runQorex(() =>
    qorexSignAndBroadcast({
      chainId: CHAIN_ID,
      messages: [
        { typeUrl: "/cosmos.bank.v1beta1.MsgSend", value: encodeMsgSend(address, address, "1") },
      ],
      memo,
    }),
  );
  return result as unknown as BroadcastResult;
}

/**
 * Re-establishes the QoreX session right before signing, as connectQorex() does:
 * enable(CHAIN_ID) lets QoreX ask the user to unlock (after auto-lock or the
 * extension sleeping) and re-confirms the site, and getKey() checks that the
 * active QoreX account is still `expectedAddress`.
 */
export async function ensureQorexSession(expectedAddress: string): Promise<void> {
  const native = getQorexNative();
  if (!native) {
    throw new Error("QoreX was not detected. Install or unlock the QoreX extension, then refresh this page.");
  }
  // One place in the QoreX queue for enable + getKey. Retried once if the extension's channel
  // dropped (it slept or was reloaded) or QoreX still had another request from this site open.
  const key = await retrySessionStepOnce(() =>
    runQorex(async () => {
      await native.enable(CHAIN_ID);
      return native.getKey(CHAIN_ID);
    }),
  );
  const active = key?.bech32Address ?? "";
  if (active.toLowerCase() !== expectedAddress.trim().toLowerCase()) {
    throw new AccountMismatchError(active, expectedAddress);
  }
}

/**
 * QoreX's active account WITHOUT enable(): getKey only, for the quiet focus check.
 * Returns null if QoreX isn't there or doesn't answer; never throws. Queued like every QoreX call,
 * and gives up its place after a few seconds so a getKey QoreX never answers can't block signing.
 */
export async function readQorexActiveAddress(): Promise<string | null> {
  const native = getQorexNative();
  if (!native) return null;
  try {
    const key = await runQorex(() =>
      withTimeout(native.getKey(CHAIN_ID), QUIET_GETKEY_TIMEOUT_MS, "QoreX didn't answer the account check."),
    );
    return key?.bech32Address ?? null;
  } catch {
    return null;
  }
}

/**
 * Hybrid-signed MsgSend from `from` to `to` carrying `memo`: Credora's way of
 * authenticating a write, since QoreX can't sign arbitrary messages.
 */
export async function sendHybridMemo(
  from: string,
  to: string,
  memo: string,
  amountUqor = "1",
): Promise<BroadcastResult> {
  if (new TextEncoder().encode(memo).length > 256) throw new Error("Memo is longer than 256 bytes.");
  await ensureQorexSession(from);
  let result;
  try {
    // Never retried: a second call could send a second transaction.
    result = await runQorex(() =>
      qorexSignAndBroadcast({
        chainId: CHAIN_ID,
        messages: [{ typeUrl: "/cosmos.bank.v1beta1.MsgSend", value: encodeMsgSend(from, to, amountUqor) }],
        memo,
      }),
    );
  } catch (error) {
    throw new QorexSignError(error);
  }
  return result as unknown as BroadcastResult;
}

/* ---------- On-chain evidence ---------- */
export type HybridEvidence = {
  txHash: string;
  code: number;
  height: string;
  memo: string;
  classicalSigBytes: number;
  pqcAlgorithm: string | null;
  pqcSigBytes: number;
  verifyStatus: string | null;
  chainVerified: boolean;
};

type TxLookup = {
  tx?: {
    body?: {
      memo?: string;
      extension_options?: Record<string, unknown>[];
      non_critical_extension_options?: Record<string, unknown>[];
    };
    signatures?: string[];
  };
  tx_response?: {
    code?: number;
    height?: string;
    events?: { type: string; attributes?: { key: string; value: string }[] }[];
  };
};

export async function fetchHybridEvidence(txHash: string, attempts = 15): Promise<HybridEvidence> {
  for (let i = 0; i < attempts; i++) {
    const res = await fetch(`${REST_URL}/cosmos/tx/v1beta1/txs/${txHash}`);
    if (res.ok) return parseEvidence(txHash, (await res.json()) as TxLookup);
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error("Transaction not found on chain yet. It may still be confirming. Try inspecting it again shortly.");
}

function parseEvidence(txHash: string, data: TxLookup): HybridEvidence {
  const body = data.tx?.body;
  const extensions = [
    ...(body?.extension_options ?? []),
    ...(body?.non_critical_extension_options ?? []),
  ];
  const pqc = extensions.find((e) => String(e["@type"] ?? "").includes("PQCHybridSignature"));
  const pqcSig = typeof pqc?.["pqc_signature"] === "string" ? (pqc["pqc_signature"] as string) : "";
  const pqcSigBytes = pqcSig ? base64ByteLength(pqcSig) : 0;

  const verifyEvents = (data.tx_response?.events ?? []).filter((e) => e.type === "pqc_hybrid_verify");
  const statuses = verifyEvents.map(
    (e) => (e.attributes ?? []).find((a) => a.key === "status")?.value ?? null,
  );
  const verifyStatus = statuses.includes("verified") ? "verified" : statuses[0] ?? null;

  const code = data.tx_response?.code ?? -1;
  const firstSig = data.tx?.signatures?.[0];

  return {
    txHash,
    code,
    height: data.tx_response?.height ?? "",
    memo: body?.memo ?? "",
    classicalSigBytes: firstSig ? base64ByteLength(firstSig) : 0,
    pqcAlgorithm: pqc ? String(pqc["algorithm_id"] ?? "") : null,
    pqcSigBytes,
    verifyStatus,
    chainVerified: code === 0 && verifyStatus === "verified" && pqcSigBytes === MLDSA87_SIGNATURE_BYTES,
  };
}