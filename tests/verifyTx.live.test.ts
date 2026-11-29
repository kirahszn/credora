/** Live checks against QoreChain testnet REST, using the real Stage 3 transaction. */
import { describe, expect, it } from "vitest";

import { verifyMemoTx } from "../api/_lib/verifyTx.js";

const STAGE3_TX = "BA84C602CF29AA463376972B09190756E8DC9A6F38D9FD9F9CEDFFFF674F07EA";
const STAGE3_ADDRESS = "qor15sw3awwp8lr3hdqzcu09v3dfajn3zktk72mn67";
const STAGE3_MEMO = "credora:v1:hello:2026-11-28T16:34:49.774Z";

describe("verifyMemoTx (live testnet)", () => {
  it("passes the real Stage 3 tx with its real memo", async () => {
    const result = await verifyMemoTx({
      txHash: STAGE3_TX,
      expectedFrom: STAGE3_ADDRESS,
      expectedTo: STAGE3_ADDRESS,
      expectedMemo: STAGE3_MEMO,
    });
    expect(result).toEqual({
      ok: true,
      height: expect.stringMatching(/^\d+$/),
      txHash: STAGE3_TX,
      blockTime: "2026-11-28T16:34:54Z",
    });
  }, 60_000);

  it("fails the real Stage 3 tx when the memo doesn't match", async () => {
    const result = await verifyMemoTx({
      txHash: STAGE3_TX,
      expectedFrom: STAGE3_ADDRESS,
      expectedTo: STAGE3_ADDRESS,
      expectedMemo: "credora:v1:claim:x",
    });
    expect(result).toEqual({ ok: false, reason: "The transaction memo doesn't match this claim." });
  }, 60_000);
});
