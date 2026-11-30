/** POST /api/certificates/:certHash/revoke logic with a mocked DB and chain. */
import { describe, expect, it, vi } from "vitest";

import { HttpError } from "../api/_lib/http.js";
import { revokeCertificate } from "../api/_lib/revokeCertificate.js";
import { checkTx, type TxLookup, type VerifyMemoTxInput } from "../api/_lib/verifyTx.js";
import { revokeMemo } from "../src/lib/canonical.js";
import type { Certificate } from "../src/lib/claimRules.js";
import { base64OfLength, qorAddress } from "./fixtures.js";

const HOLDER = qorAddress(1);
const ISSUER = qorAddress(2);
const CERT = "e".repeat(64);
const TX = "F".repeat(64);

const CERTIFICATE: Certificate = {
  certHash: CERT,
  claimHash: "a".repeat(64),
  holder: HOLDER,
  issuer: ISSUER,
  payload: "{}",
  issuedAt: "2026-11-29T12:00:00Z",
  issueTx: "1".repeat(64),
  issueHeight: "1000",
  issueBlockTime: "2026-11-29T12:00:40Z",
  issuerPqcPubkeySha256: "f".repeat(64),
  revoked: false,
  revokeTx: null,
  revokedAt: null,
  createdAt: "2026-11-29T12:01:00Z",
};

function chainTx(memo: string, from = ISSUER, to = HOLDER): TxLookup {
  return {
    tx: {
      body: {
        messages: [
          { "@type": "/cosmos.bank.v1beta1.MsgSend", from_address: from, to_address: to, amount: [{ denom: "uqor", amount: "1" }] },
        ],
        memo,
        extension_options: [{ "@type": "/qorechain.pqc.v1.PQCHybridSignature", pqc_signature: base64OfLength(4627) }],
      },
    },
    tx_response: {
      code: 0,
      height: "1500",
      timestamp: "2026-12-01T09:00:00Z",
      events: [{ type: "pqc_hybrid_verify", attributes: [{ key: "address", value: from }, { key: "status", value: "verified" }] }],
    },
  };
}

function makeDeps(tx: TxLookup, start: Certificate = { ...CERTIFICATE }) {
  let row: Certificate = start;
  return {
    findCertificate: vi.fn(async (hash: string) => (hash === row.certHash ? row : null)),
    verifyMemoTx: vi.fn(async (input: VerifyMemoTxInput) => checkTx(tx, input, input.txHash.toUpperCase())),
    revoke: vi.fn(async (_hash: string, txHash: string, revokedAt: string | null) => {
      if (row.revoked) return null;
      row = { ...row, revoked: true, revokeTx: txHash, revokedAt: revokedAt ?? "now" };
      return row;
    }),
  };
}

async function expectHttpError(promise: Promise<unknown>, status: number, message: RegExp): Promise<void> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(HttpError);
  expect((error as HttpError).status).toBe(status);
  expect((error as HttpError).message).toMatch(message);
}

describe("revokeCertificate", () => {
  it("revokes with a correct issuer → holder revoke tx, using the block time", async () => {
    const deps = makeDeps(chainTx(revokeMemo(CERT)));
    const result = await revokeCertificate(CERT, { txHash: TX }, deps);
    expect(result.status).toBe(200);
    expect(result.body.certificate).toMatchObject({ revoked: true, revokeTx: TX, revokedAt: "2026-12-01T09:00:00Z" });
    expect(deps.verifyMemoTx).toHaveBeenCalledWith({
      txHash: TX,
      expectedFrom: ISSUER,
      expectedTo: HOLDER,
      expectedMemo: revokeMemo(CERT),
    });
  });

  it("refuses a revoke tx signed by someone other than the issuer", async () => {
    const deps = makeDeps(chainTx(revokeMemo(CERT), HOLDER, ISSUER));
    await expectHttpError(revokeCertificate(CERT, { txHash: TX }, deps), 422, /sent from a different address/);
    expect(deps.revoke).not.toHaveBeenCalled();
  });

  it("refuses a tx whose memo isn't the revoke memo for this certificate", async () => {
    const deps = makeDeps(chainTx(`credora:v1:issue:${CERT}`));
    await expectHttpError(revokeCertificate(CERT, { txHash: TX }, deps), 422, /memo doesn't match/);
  });

  it("returns 409 when the certificate is already revoked by another tx", async () => {
    const deps = makeDeps(chainTx(revokeMemo(CERT)), { ...CERTIFICATE, revoked: true, revokeTx: "9".repeat(64) });
    await expectHttpError(revokeCertificate(CERT, { txHash: TX }, deps), 409, /already revoked/);
    expect(deps.verifyMemoTx).not.toHaveBeenCalled();
  });

  it("is idempotent for the same revoke tx", async () => {
    const deps = makeDeps(chainTx(revokeMemo(CERT)));
    const first = await revokeCertificate(CERT, { txHash: TX }, deps);
    const second = await revokeCertificate(CERT, { txHash: TX.toLowerCase() }, deps);
    expect(second.status).toBe(200);
    expect(second.body.certificate).toEqual(first.body.certificate);
    expect(deps.revoke).toHaveBeenCalledTimes(1);
  });

  it("returns 404 for an unknown certificate and 400 for bad input", async () => {
    const deps = makeDeps(chainTx(revokeMemo(CERT)));
    await expectHttpError(revokeCertificate("b".repeat(64), { txHash: TX }, deps), 404, /No certificate/);
    await expectHttpError(revokeCertificate("xyz", { txHash: TX }, deps), 400, /64 hexadecimal/);
    await expectHttpError(revokeCertificate(CERT, { txHash: "nope" }, deps), 400, /64 hexadecimal/);
  });
});
