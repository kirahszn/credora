import { describe, expect, it, vi } from "vitest";

import { checkTx, verifyMemoTx, type TxLookup, type VerifyMemoTxInput } from "../api/_lib/verifyTx.js";
import { base64OfLength, qorAddress } from "./fixtures.js";

const FROM = qorAddress(1);
const TO = qorAddress(2);
const MEMO = `credora:v1:claim:${"a".repeat(64)}`;
const HASH = "B".repeat(64);
const INPUT: VerifyMemoTxInput = { txHash: HASH, expectedFrom: FROM, expectedTo: TO, expectedMemo: MEMO };

/** Shaped like a real QoreChain REST response (see the Stage 3 tx). */
function goodTx(): TxLookup {
  return {
    tx: {
      body: {
        messages: [
          {
            "@type": "/cosmos.bank.v1beta1.MsgSend",
            from_address: FROM,
            to_address: TO,
            amount: [{ denom: "uqor", amount: "1" }],
          },
        ],
        memo: MEMO,
        extension_options: [
          {
            "@type": "/qorechain.pqc.v1.PQCHybridSignature",
            algorithm_id: 1,
            pqc_signature: base64OfLength(4627),
            pqc_public_key: "",
          },
        ],
        non_critical_extension_options: [],
      },
    },
    tx_response: {
      code: 0,
      height: "10919865",
      txhash: HASH,
      events: [
        { type: "pqc_verify", attributes: [{ key: "address", value: FROM }, { key: "status", value: "algorithm_active" }] },
        {
          type: "pqc_hybrid_verify",
          attributes: [
            { key: "address", value: FROM },
            { key: "algorithm_id", value: "dilithium5" },
            { key: "status", value: "verified" },
          ],
        },
      ],
    },
  };
}

type Mutate = (tx: TxLookup) => void;
const body = (tx: TxLookup) => tx.tx!.body!;
const msg = (tx: TxLookup) => body(tx).messages![0]!;
const hybridEvent = (tx: TxLookup) => tx.tx_response!.events!.find((e) => e.type === "pqc_hybrid_verify")!;

describe("checkTx", () => {
  it("passes a correct hybrid-signed memo tx", () => {
    expect(checkTx(goodTx(), INPUT, HASH)).toEqual({ ok: true, height: "10919865", txHash: HASH });
  });

  it("accepts the PQC extension in non_critical_extension_options too", () => {
    const tx = goodTx();
    body(tx).non_critical_extension_options = body(tx).extension_options;
    body(tx).extension_options = [];
    expect(checkTx(tx, INPUT, HASH).ok).toBe(true);
  });

  const failures: [string, Mutate, RegExp][] = [
    ["failed tx code", (tx) => (tx.tx_response!.code = 5), /failed on QoreChain \(code 5\)/],
    ["two messages", (tx) => body(tx).messages!.push(msg(tx)), /exactly one message/],
    ["no messages", (tx) => (body(tx).messages = []), /exactly one message/],
    ["wrong message type", (tx) => (msg(tx)["@type"] = "/cosmos.staking.v1beta1.MsgDelegate"), /isn't a QOR transfer/],
    ["wrong sender", (tx) => (msg(tx).from_address = qorAddress(9)), /sent from a different address/],
    ["wrong recipient", (tx) => (msg(tx).to_address = qorAddress(9)), /sent to a different address/],
    ["zero amount", (tx) => (msg(tx).amount = [{ denom: "uqor", amount: "0" }]), /at least 1 uqor/],
    ["wrong denom", (tx) => (msg(tx).amount = [{ denom: "uatom", amount: "5" }]), /at least 1 uqor/],
    ["memo mismatch", (tx) => (body(tx).memo = `${MEMO}x`), /memo doesn't match/],
    ["no PQC extension", (tx) => (body(tx).extension_options = []), /no post-quantum/],
    [
      "short PQC signature",
      (tx) => (body(tx).extension_options![0]!["pqc_signature"] = base64OfLength(2420)),
      /isn't a full ML-DSA-87 signature/,
    ],
    ["no hybrid verify event", (tx) => (tx.tx_response!.events = []), /verified hybrid signature/],
    [
      "hybrid verify not verified",
      (tx) => (hybridEvent(tx).attributes!.find((a) => a.key === "status")!.value = "failed"),
      /verified hybrid signature/,
    ],
    [
      "hybrid verify for another address",
      (tx) => (hybridEvent(tx).attributes!.find((a) => a.key === "address")!.value = qorAddress(9)),
      /verified hybrid signature/,
    ],
    ["incomplete response", (tx) => delete tx.tx, /incomplete transaction/],
  ];

  it.each(failures)("fails on %s", (_name, mutate, reason) => {
    const tx = goodTx();
    mutate(tx);
    const result = checkTx(tx, INPUT, HASH);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(reason);
  });
});

describe("verifyMemoTx", () => {
  const okResponse = () => new Response(JSON.stringify(goodTx()), { status: 200 });
  const notFound = () => new Response(JSON.stringify({ code: 5, message: "tx not found" }), { status: 404 });

  it("rejects a malformed hash without fetching", async () => {
    const fetchImpl = vi.fn();
    const result = await verifyMemoTx({ ...INPUT, txHash: "xyz" }, { fetchImpl });
    expect(result).toEqual({ ok: false, reason: expect.stringMatching(/64 hexadecimal/) });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("fetches the uppercase hash from QoreChain REST", async () => {
    const fetchImpl = vi.fn(async () => okResponse());
    const result = await verifyMemoTx({ ...INPUT, txHash: HASH.toLowerCase() }, { fetchImpl, delayMs: 0 });
    expect(result.ok).toBe(true);
    expect(fetchImpl).toHaveBeenCalledWith(`https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/${HASH}`, expect.anything());
  });

  it("retries while the tx isn't indexed yet", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(notFound())
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(okResponse());
    const result = await verifyMemoTx(INPUT, { fetchImpl, delayMs: 0 });
    expect(result.ok).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("gives up after 5 attempts", async () => {
    const fetchImpl = vi.fn(async () => notFound());
    const result = await verifyMemoTx(INPUT, { fetchImpl, delayMs: 0 });
    expect(result).toEqual({ ok: false, reason: expect.stringMatching(/wasn't found on QoreChain/) });
    expect(fetchImpl).toHaveBeenCalledTimes(5);
  });

  it("stops on other HTTP errors", async () => {
    const fetchImpl = vi.fn(async () => new Response("bad gateway", { status: 502 }));
    const result = await verifyMemoTx(INPUT, { fetchImpl, delayMs: 0 });
    expect(result).toEqual({ ok: false, reason: expect.stringMatching(/HTTP 502/) });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
