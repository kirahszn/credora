/**
 * Server-side proof that a write was authorised: fetch the tx from QoreChain REST
 * and check it is a successful, hybrid-signed (ML-DSA-87) MsgSend with the exact memo.
 */
import { normalizeTxHash } from "../../src/lib/claimRules.js";

export const QORE_REST_URL = "https://api-testnet.qore.host";
export const MLDSA87_SIGNATURE_BYTES = 4627;
const MSG_SEND = "/cosmos.bank.v1beta1.MsgSend";

export type VerifyMemoTxInput = {
  txHash: string;
  expectedFrom: string;
  expectedTo: string;
  expectedMemo: string;
};

export type VerifyMemoTxResult =
  | {
      ok: true;
      height: string;
      txHash: string;
      /** Block time from tx_response.timestamp (ISO), when QoreChain returns it. */
      blockTime?: string;
    }
  | { ok: false; reason: string };

export type VerifyOptions = {
  fetchImpl?: typeof fetch;
  restUrl?: string;
  attempts?: number;
  delayMs?: number;
};

type Coin = { denom?: string; amount?: string };
type Message = { "@type"?: string; from_address?: string; to_address?: string; amount?: Coin[] };
type Event = { type?: string; attributes?: { key?: string; value?: string }[] };

export type TxLookup = {
  tx?: {
    body?: {
      messages?: Message[];
      memo?: string;
      extension_options?: Record<string, unknown>[];
      non_critical_extension_options?: Record<string, unknown>[];
    };
  };
  tx_response?: { code?: number; height?: string; txhash?: string; timestamp?: string; events?: Event[] };
};

function base64ByteLength(b64: string): number {
  const clean = b64.replace(/\s/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 !== 0) return -1;
  const padding = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
  return (clean.length / 4) * 3 - padding;
}

const fail = (reason: string): VerifyMemoTxResult => ({ ok: false, reason });
const same = (a: string | undefined, b: string): boolean => (a ?? "").toLowerCase() === b.trim().toLowerCase();

/** Pure check of a fetched tx against the expectations. Exported for tests. */
export function checkTx(data: TxLookup, input: VerifyMemoTxInput, txHash: string): VerifyMemoTxResult {
  const response = data.tx_response;
  const body = data.tx?.body;
  if (!response || !body) return fail("QoreChain returned an incomplete transaction.");

  if (response.code !== 0) {
    return fail(`The transaction failed on QoreChain (code ${response.code ?? "unknown"}).`);
  }

  const messages = body.messages ?? [];
  if (messages.length !== 1) return fail("The transaction must contain exactly one message.");
  const msg = messages[0] as Message;
  if (msg["@type"] !== MSG_SEND) return fail("The transaction isn't a QOR transfer (MsgSend).");
  if (!same(msg.from_address, input.expectedFrom)) {
    return fail("The transaction was sent from a different address than expected.");
  }
  if (!same(msg.to_address, input.expectedTo)) {
    return fail("The transaction was sent to a different address than expected.");
  }
  const uqor = (msg.amount ?? []).find((c) => c.denom === "uqor")?.amount ?? "";
  if (!/^\d+$/.test(uqor) || BigInt(uqor) < 1n) return fail("The transaction must transfer at least 1 uqor.");

  if (body.memo !== input.expectedMemo) return fail("The transaction memo doesn't match this claim.");

  const extensions = [...(body.extension_options ?? []), ...(body.non_critical_extension_options ?? [])];
  const pqc = extensions.find((e) => String(e["@type"] ?? "").includes("PQCHybridSignature"));
  if (!pqc) return fail("The transaction has no post-quantum (ML-DSA-87) signature.");
  const signature = typeof pqc["pqc_signature"] === "string" ? (pqc["pqc_signature"] as string) : "";
  if (base64ByteLength(signature) !== MLDSA87_SIGNATURE_BYTES) {
    return fail("The post-quantum signature isn't a full ML-DSA-87 signature.");
  }

  const verified = (response.events ?? []).some((event) => {
    if (event.type !== "pqc_hybrid_verify") return false;
    const attr = (key: string): string | undefined => event.attributes?.find((a) => a.key === key)?.value;
    return attr("status") === "verified" && same(attr("address"), input.expectedFrom);
  });
  if (!verified) return fail("QoreChain didn't record a verified hybrid signature from the sender.");

  const result: VerifyMemoTxResult = { ok: true, height: response.height ?? "", txHash };
  if (response.timestamp) result.blockTime = response.timestamp;
  return result;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Fetches the tx (retrying while it isn't indexed yet) and checks it. */
export async function verifyMemoTx(input: VerifyMemoTxInput, options: VerifyOptions = {}): Promise<VerifyMemoTxResult> {
  const txHash = normalizeTxHash(input.txHash);
  if (!txHash) return fail("The transaction hash must be 64 hexadecimal characters.");

  const fetchImpl = options.fetchImpl ?? fetch;
  const restUrl = options.restUrl ?? QORE_REST_URL;
  const attempts = options.attempts ?? 5;
  const delayMs = options.delayMs ?? 2000;
  let lastProblem = "The transaction wasn't found on QoreChain yet. It may still be confirming; try again shortly.";

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetchImpl(`${restUrl}/cosmos/tx/v1beta1/txs/${txHash}`, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return checkTx((await res.json()) as TxLookup, input, txHash);

      const text = await res.text().catch(() => "");
      const notFound = res.status === 404 || /not found/i.test(text);
      if (!notFound) return fail(`QoreChain couldn't return the transaction (HTTP ${res.status}).`);
    } catch {
      lastProblem = "QoreChain couldn't be reached to check the transaction. Try again shortly.";
    }
    if (attempt < attempts) await sleep(delayMs);
  }
  return fail(lastProblem);
}
