/** POST /api/certificates logic with mocked DB, tx verification and PQC REST. */
import { describe, expect, it, vi } from "vitest";

import { HttpError } from "../api/_lib/http.js";
import { issueCertificate, type IssueDeps } from "../api/_lib/issueCertificate.js";
import { fetchPqcKeyHash } from "../api/_lib/pqc.js";
import { checkTx, type TxLookup, type VerifyMemoTxInput } from "../api/_lib/verifyTx.js";
import { digestCertificate, issueMemo } from "../src/lib/canonical.js";
import type { Certificate, Claim } from "../src/lib/claimRules.js";
import { base64OfLength, qorAddress } from "./fixtures.js";

const HOLDER = qorAddress(1);
const ISSUER = qorAddress(2);
const TX = "C".repeat(64);
const ISSUED_AT = "2026-11-29T12:00:00Z";

const CLAIM: Claim = {
  claimHash: "a".repeat(64),
  holder: HOLDER,
  issuer: ISSUER,
  category: "work",
  title: "Frontend Engineer",
  startDate: "2025-01-01",
  endDate: null,
  description: "Built and shipped the verification flow.",
  descriptionHash: "b".repeat(64),
  status: "pending",
  submitTx: "D".repeat(64),
  decisionTx: null,
  createdAt: "2026-11-28T10:00:00Z",
  decidedAt: null,
  certHash: null,
};

/** A chain tx shaped like the real QoreChain REST response, for the given memo/signer. */
function chainTx(memo: string, from = ISSUER, to = HOLDER, timestamp = "2026-11-29T12:00:40Z"): TxLookup {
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
      height: "12345",
      timestamp,
      events: [{ type: "pqc_hybrid_verify", attributes: [{ key: "address", value: from }, { key: "status", value: "verified" }] }],
    },
  };
}

async function correctMemo(issuedAt = ISSUED_AT): Promise<string> {
  return issueMemo((await digestCertificate(CLAIM, issuedAt)).certHash);
}

type Setup = { claim?: Claim | null; existing?: Certificate | null; tx?: TxLookup; approveReturnsNull?: boolean };

function makeDeps(setup: Setup = {}) {
  let stored: Certificate | null = setup.existing ?? null;
  let claim: Claim | null = setup.claim === undefined ? { ...CLAIM } : setup.claim;
  const deps = {
    findClaim: vi.fn(async () => claim),
    findCertificateByClaim: vi.fn(async () => stored),
    // Real check logic against the mocked chain response.
    verifyMemoTx: vi.fn(async (input: VerifyMemoTxInput) => checkTx(setup.tx as TxLookup, input, input.txHash.toUpperCase())),
    issuerKeyHash: vi.fn(async () => ({ ok: true as const, sha256: "f".repeat(64), bytes: 2592 })),
    approveAndInsert: vi.fn(async (row: Parameters<IssueDeps["approveAndInsert"]>[0]) => {
      if (setup.approveReturnsNull || !claim || claim.status !== "pending") return null;
      claim = { ...claim, status: "approved", decisionTx: row.txHash, certHash: row.certHash };
      stored = {
        certHash: row.certHash,
        claimHash: row.claimHash,
        holder: row.holder,
        issuer: row.issuer,
        payload: row.payload,
        issuedAt: row.issuedAt,
        issueTx: row.txHash,
        issueHeight: row.height,
        issueBlockTime: row.blockTime,
        issuerPqcPubkeySha256: row.issuerPqcPubkeySha256,
        revoked: false,
        revokeTx: null,
        revokedAt: null,
        createdAt: "2026-11-29T12:01:00Z",
      };
      return stored;
    }),
  };
  return deps;
}

const body = (overrides: Record<string, unknown> = {}) => ({ claimHash: CLAIM.claimHash, issuedAt: ISSUED_AT, txHash: TX, ...overrides });

async function expectHttpError(promise: Promise<unknown>, status: number, message: RegExp): Promise<void> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(HttpError);
  expect((error as HttpError).status).toBe(status);
  expect((error as HttpError).message).toMatch(message);
}

describe("issueCertificate", () => {
  it("issues a certificate for a pending claim with a correct issue tx", async () => {
    const deps = makeDeps({ tx: chainTx(await correctMemo()) });
    const result = await issueCertificate(body(), deps);

    expect(result.status).toBe(201);
    const { certHash, canonical } = await digestCertificate(CLAIM, ISSUED_AT);
    expect(result.body.certificate).toMatchObject({
      certHash,
      payload: canonical,
      issueTx: TX,
      issueHeight: "12345",
      issueBlockTime: "2026-11-29T12:00:40Z",
      issuerPqcPubkeySha256: "f".repeat(64),
    });
    expect(result.body.claim.status).toBe("approved");
    expect(deps.verifyMemoTx).toHaveBeenCalledWith({
      txHash: TX,
      expectedFrom: ISSUER,
      expectedTo: HOLDER,
      expectedMemo: issueMemo(certHash),
    });
    expect(deps.issuerKeyHash).toHaveBeenCalledWith(ISSUER);
  });

  it("rejects a tx signed by someone other than the issuer", async () => {
    const deps = makeDeps({ tx: chainTx(await correctMemo(), HOLDER, ISSUER) });
    await expectHttpError(issueCertificate(body(), deps), 422, /sent from a different address/);
    expect(deps.approveAndInsert).not.toHaveBeenCalled();
  });

  it("rejects a tx whose memo is for a different certificate", async () => {
    const otherMemo = await correctMemo("2026-11-29T12:00:01Z");
    const deps = makeDeps({ tx: chainTx(otherMemo) });
    await expectHttpError(issueCertificate(body(), deps), 422, /memo doesn't match/);
    expect(deps.approveAndInsert).not.toHaveBeenCalled();
  });

  it("returns 409 when the claim is no longer pending", async () => {
    const deps = makeDeps({ claim: { ...CLAIM, status: "rejected" }, tx: chainTx(await correctMemo()) });
    await expectHttpError(issueCertificate(body(), deps), 409, /already decided/);
    expect(deps.verifyMemoTx).not.toHaveBeenCalled();
  });

  it("returns 409 when the claim was decided concurrently (0 rows updated)", async () => {
    const deps = makeDeps({ tx: chainTx(await correctMemo()), approveReturnsNull: true });
    await expectHttpError(issueCertificate(body(), deps), 409, /already decided/);
  });

  it("rejects an issuedAt more than 10 minutes from the block time", async () => {
    const deps = makeDeps({ tx: chainTx(await correctMemo(), ISSUER, HOLDER, "2026-11-29T12:10:01Z") });
    await expectHttpError(issueCertificate(body(), deps), 422, /more than 10 minutes/);
    expect(deps.approveAndInsert).not.toHaveBeenCalled();
  });

  it("is idempotent: the same claim and tx again returns the existing certificate", async () => {
    const deps = makeDeps({ tx: chainTx(await correctMemo()) });
    const first = await issueCertificate(body(), deps);
    const second = await issueCertificate(body({ txHash: TX.toLowerCase() }), deps);

    expect(second.status).toBe(200);
    expect(second.body.certificate).toEqual(first.body.certificate);
    expect(deps.approveAndInsert).toHaveBeenCalledTimes(1);
    expect(deps.verifyMemoTx).toHaveBeenCalledTimes(1);
  });

  it("returns 409 for a different tx once a certificate exists", async () => {
    const deps = makeDeps({ tx: chainTx(await correctMemo()) });
    await issueCertificate(body(), deps);
    await expectHttpError(issueCertificate(body({ txHash: "E".repeat(64) }), deps), 409, /already decided/);
  });

  it("refuses when the issuer has no registered post-quantum key", async () => {
    const deps = makeDeps({ tx: chainTx(await correctMemo()) });
    deps.issuerKeyHash.mockResolvedValueOnce({ ok: false, reason: "The issuer has no post-quantum key registered on QoreChain." } as never);
    await expectHttpError(issueCertificate(body(), deps), 422, /no post-quantum key/);
    expect(deps.approveAndInsert).not.toHaveBeenCalled();
  });

  it.each([
    ["bad claim hash", { claimHash: "xyz" }, /claim ID/],
    ["issuedAt with milliseconds", { issuedAt: "2026-11-29T12:00:00.000Z" }, /whole-second UTC/],
    ["missing issuedAt", { issuedAt: undefined }, /whole-second UTC/],
    ["bad tx hash", { txHash: "nope" }, /64 hexadecimal/],
  ])("returns 400 for %s", async (_name, overrides, message) => {
    await expectHttpError(issueCertificate(body(overrides), makeDeps()), 400, message);
  });

  it("returns 404 for an unknown claim", async () => {
    await expectHttpError(issueCertificate(body(), makeDeps({ claim: null })), 404, /No claim/);
  });
});

describe("fetchPqcKeyHash", () => {
  const respond = (data: unknown) => vi.fn(async () => new Response(JSON.stringify(data), { status: 200 }));

  it("hashes the decoded public_key bytes", async () => {
    const key = Buffer.alloc(2592, 7).toString("base64");
    const result = await fetchPqcKeyHash(ISSUER, { fetchImpl: respond({ found: true, account: { public_key: key } }) });
    const expected = (await import("node:crypto")).createHash("sha256").update(Buffer.alloc(2592, 7)).digest("hex");
    expect(result).toEqual({ ok: true, sha256: expected, bytes: 2592 });
  });

  it("requires found:true", async () => {
    const result = await fetchPqcKeyHash(ISSUER, { fetchImpl: respond({ found: false, account: null }) });
    expect(result).toEqual({ ok: false, reason: expect.stringMatching(/no post-quantum key/) });
  });
});
