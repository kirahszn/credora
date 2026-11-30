/** Independent verification (src/lib/verify.ts) against a mocked QoreChain REST. */
import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { digestCertificate, issueMemo, revokeMemo, sha256Hex, type CertificatePayload } from "../src/lib/canonical.js";
import {
  buildCertificateFile,
  parseCertificateFile,
  verifyCertificate,
  type CertificateRecord,
  type CheckKey,
  type FetchJson,
  type VerifyReport,
} from "../src/lib/verify.js";
import { base64OfLength, qorAddress } from "./fixtures.js";

const HOLDER = qorAddress(1);
const ISSUER = qorAddress(2);
const OTHER = qorAddress(9);
const ISSUE_TX = "A1".repeat(32);
const REVOKE_TX = "B2".repeat(32);
const DESCRIPTION = "Built and shipped the verification flow for Credora.";
const KEY_BYTES = Buffer.alloc(2592, 5);
const KEY_SHA = createHash("sha256").update(KEY_BYTES).digest("hex");

async function makeRecord(): Promise<CertificateRecord> {
  const { payload, certHash } = await digestCertificate(
    {
      claimHash: "c".repeat(64),
      holder: HOLDER,
      issuer: ISSUER,
      category: "work",
      title: "Frontend Engineer",
      startDate: "2025-01-01",
      endDate: "2026-10-31",
      descriptionHash: await sha256Hex(DESCRIPTION),
    },
    "2026-11-29T12:00:00Z",
  );
  return {
    source: "api",
    certId: certHash,
    payload,
    description: DESCRIPTION,
    issueTx: ISSUE_TX,
    issuerPqcPubkeySha256: KEY_SHA,
    apiRevocation: { revoked: false, revokeTx: null, revokedAt: null },
  };
}

type TxOpts = { memo: string; from?: string; to?: string; code?: number; pqcEvent?: boolean; sigBytes?: number; height?: string; hash?: string; time?: string };

function txResponse(o: TxOpts) {
  const from = o.from ?? ISSUER;
  return {
    txhash: o.hash ?? ISSUE_TX,
    code: o.code ?? 0,
    height: o.height ?? "1000",
    timestamp: o.time ?? "2026-11-29T12:00:40Z",
    tx: {
      body: {
        messages: [
          { "@type": "/cosmos.bank.v1beta1.MsgSend", from_address: from, to_address: o.to ?? HOLDER, amount: [{ denom: "uqor", amount: "1" }] },
        ],
        memo: o.memo,
        extension_options: [{ "@type": "/qorechain.pqc.v1.PQCHybridSignature", pqc_signature: base64OfLength(o.sigBytes ?? 4627) }],
      },
    },
    events:
      o.pqcEvent === false
        ? []
        : [{ type: "pqc_hybrid_verify", attributes: [{ key: "address", value: from }, { key: "status", value: "verified" }] }],
  };
}

type ChainSetup = {
  issueTx?: TxOpts | "missing";
  account?: { found: boolean; key?: Buffer };
  issuerTxs?: ReturnType<typeof txResponse>[];
  fail?: "all" | "tx" | "search";
};

function chain(record: CertificateRecord, setup: ChainSetup = {}): FetchJson {
  return async (path) => {
    if (setup.fail === "all") throw new TypeError("Failed to fetch");
    if (path.startsWith("/cosmos/tx/v1beta1/txs?")) {
      if (setup.fail === "search") throw new TypeError("Failed to fetch");
      const page = Number(new URLSearchParams(path.split("?")[1]).get("page") ?? "1");
      const limit = Number(new URLSearchParams(path.split("?")[1]).get("limit") ?? "50");
      const all = setup.issuerTxs ?? [txResponse({ memo: issueMemo(record.certId) })];
      return { status: 200, body: { tx_responses: all.slice((page - 1) * limit, page * limit), total: String(all.length) } };
    }
    if (path.startsWith("/cosmos/tx/v1beta1/txs/")) {
      if (setup.fail === "tx") throw new TypeError("Failed to fetch");
      if (setup.issueTx === "missing") return { status: 404, body: { code: 5, message: "tx not found" } };
      const r = txResponse(setup.issueTx ?? { memo: issueMemo(record.certId) });
      return { status: 200, body: { tx: r.tx, tx_response: r } };
    }
    if (path.startsWith("/qorechain/pqc/v1/account/")) {
      const a = setup.account ?? { found: true, key: KEY_BYTES };
      return { status: 200, body: a.found ? { found: true, account: { public_key: (a.key ?? KEY_BYTES).toString("base64") } } : { found: false, account: null } };
    }
    return { status: 404, body: null };
  };
}

const status = (report: VerifyReport, key: CheckKey) => report.checks.find((c) => c.key === key)!;
const statuses = (report: VerifyReport) => report.checks.map((c) => c.status);

describe("verifyCertificate", () => {
  it("passes all five checks for a genuine certificate", async () => {
    const record = await makeRecord();
    const report = await verifyCertificate(record, { fetchJson: chain(record) });
    expect(statuses(report)).toEqual(["pass", "pass", "pass", "pass", "pass"]);
    expect(report.outcome).toEqual({ kind: "valid" });
  });

  it("fails check 2 when the title was edited (e.g. in a downloaded file)", async () => {
    const record = await makeRecord();
    const file = buildCertificateFile(record);
    const tampered = { ...file, payload: { ...file.payload, title: "Head of Engineering" } };
    const parsed = parseCertificateFile(JSON.stringify(tampered));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const report = await verifyCertificate(parsed.record, { fetchJson: chain(record) });
    expect(status(report, "unchanged").status).toBe("fail");
    expect(status(report, "unchanged").explanation).toMatch(/^The contents don't match what the issuer signed\./);
    expect(report.outcome).toEqual({ kind: "invalid", failed: ["Contents unchanged since issue"] });
  });

  it("fails check 2 when the description was edited", async () => {
    const record = { ...(await makeRecord()), description: `${DESCRIPTION}!` };
    const report = await verifyCertificate(record, { fetchJson: chain(record) });
    expect(status(report, "unchanged").status).toBe("fail");
  });

  it("an untouched downloaded file passes", async () => {
    const record = await makeRecord();
    const parsed = parseCertificateFile(JSON.stringify(buildCertificateFile(record)));
    if (!parsed.ok) throw new Error(parsed.error);
    const report = await verifyCertificate(parsed.record, { fetchJson: chain(record) });
    expect(report.outcome).toEqual({ kind: "valid" });
  });

  it("fails check 1 when the issue tx doesn't exist", async () => {
    const record = await makeRecord();
    const report = await verifyCertificate(record, { fetchJson: chain(record, { issueTx: "missing" }) });
    expect(status(report, "found").status).toBe("fail");
    expect(report.outcome.kind).toBe("invalid");
  });

  it("fails check 1 when the memo names another certificate", async () => {
    const record = await makeRecord();
    const report = await verifyCertificate(record, { fetchJson: chain(record, { issueTx: { memo: issueMemo("d".repeat(64)) } }) });
    expect(status(report, "found").status).toBe("fail");
    expect(status(report, "found").explanation).toMatch(/memo doesn't name this certificate/);
  });

  it("fails check 4 when the issue tx was signed by someone else", async () => {
    const record = await makeRecord();
    const report = await verifyCertificate(record, {
      fetchJson: chain(record, { issueTx: { memo: issueMemo(record.certId), from: OTHER } }),
    });
    expect(status(report, "signer").status).toBe("fail");
    expect(status(report, "signer").explanation).toMatch(/signed by a different account/);
    // The chain's verified signature is for OTHER, not the issuer.
    expect(status(report, "pqc").status).toBe("fail");
    expect(report.outcome.kind).toBe("invalid");
  });

  it("fails check 3 when there's no pqc_hybrid_verify event", async () => {
    const record = await makeRecord();
    const report = await verifyCertificate(record, {
      fetchJson: chain(record, { issueTx: { memo: issueMemo(record.certId), pqcEvent: false } }),
    });
    expect(status(report, "pqc").status).toBe("fail");
    expect(status(report, "pqc").explanation).toMatch(/didn't record a verified hybrid signature/);
  });

  it("fails check 3 when the ML-DSA-87 signature is the wrong size", async () => {
    const record = await makeRecord();
    const report = await verifyCertificate(record, {
      fetchJson: chain(record, { issueTx: { memo: issueMemo(record.certId), sigBytes: 2420 } }),
    });
    expect(status(report, "pqc").status).toBe("fail");
  });

  it("fails check 4 with 'key changed since issue' when the registered key differs", async () => {
    const record = await makeRecord();
    const report = await verifyCertificate(record, {
      fetchJson: chain(record, { account: { found: true, key: Buffer.alloc(2592, 6) } }),
    });
    expect(status(report, "signer").status).toBe("fail");
    expect(status(report, "signer").explanation).toMatch(/^Key changed since issue/);
  });

  it("fails check 4 when the issuer has no registered key", async () => {
    const record = await makeRecord();
    const report = await verifyCertificate(record, { fetchJson: chain(record, { account: { found: false } }) });
    expect(status(report, "signer").status).toBe("fail");
  });

  it("reports Revoked when a valid revoke tx is on chain", async () => {
    const record = await makeRecord();
    const issuerTxs = [
      txResponse({ memo: revokeMemo(record.certId), hash: REVOKE_TX, height: "1200", time: "2026-12-01T09:00:00Z" }),
      txResponse({ memo: "something else", hash: "C3".repeat(32), height: "1100" }),
      txResponse({ memo: issueMemo(record.certId), height: "1000" }),
    ];
    const report = await verifyCertificate(record, { fetchJson: chain(record, { issuerTxs }) });
    expect(statuses(report).slice(0, 4)).toEqual(["pass", "pass", "pass", "pass"]);
    expect(status(report, "revocation").status).toBe("fail");
    expect(status(report, "revocation").explanation).toMatch(/^Revoked on 1 December 2026/);
    expect(report.outcome).toMatchObject({ kind: "revoked", revokeTx: REVOKE_TX });
  });

  it("ignores a revoke memo that wasn't sent issuer → holder with a verified signature", async () => {
    const record = await makeRecord();
    const issuerTxs = [
      txResponse({ memo: revokeMemo(record.certId), hash: REVOKE_TX, to: OTHER, height: "1200" }),
      txResponse({ memo: revokeMemo(record.certId), hash: "D4".repeat(32), pqcEvent: false, height: "1150" }),
      txResponse({ memo: issueMemo(record.certId), height: "1000" }),
    ];
    const report = await verifyCertificate(record, { fetchJson: chain(record, { issuerTxs }) });
    expect(status(report, "revocation").status).toBe("pass");
    expect(report.outcome).toEqual({ kind: "valid" });
  });

  it("reports Revoked from Credora's flag alone, saying so", async () => {
    const record = {
      ...(await makeRecord()),
      apiRevocation: { revoked: true, revokeTx: REVOKE_TX, revokedAt: "2026-12-02T10:00:00Z" },
    };
    const report = await verifyCertificate(record, { fetchJson: chain(record) });
    expect(status(report, "revocation").status).toBe("fail");
    expect(status(report, "revocation").explanation).toMatch(/according to Credora's records/);
    expect(report.outcome).toMatchObject({ kind: "revoked", revokedAt: "2026-12-02T10:00:00Z" });
  });

  it("stops the revocation search at the issue block (no false 'too many' result)", async () => {
    const record = await makeRecord();
    const issuerTxs = Array.from({ length: 120 }, (_, i) =>
      txResponse({ memo: `noise ${i}`, hash: i.toString(16).padStart(64, "0"), height: String(2000 - i) }),
    );
    issuerTxs.push(txResponse({ memo: issueMemo(record.certId), height: "999" }));
    const report = await verifyCertificate(record, { fetchJson: chain(record, { issuerTxs }), pageSize: 50, maxPages: 6 });
    expect(status(report, "revocation").status).toBe("pass");
  });

  it("says unknown (not pass) when the issuer has more txs than it can search", async () => {
    const record = await makeRecord();
    const issuerTxs = Array.from({ length: 30 }, (_, i) =>
      txResponse({ memo: `noise ${i}`, hash: i.toString(16).padStart(64, "0"), height: String(5000 - i) }),
    );
    const report = await verifyCertificate(record, { fetchJson: chain(record, { issuerTxs }), pageSize: 10, maxPages: 2 });
    expect(status(report, "revocation").status).toBe("unknown");
    expect(report.outcome.kind).toBe("unknown");
  });

  it("network errors give 'unknown', never a pass", async () => {
    const record = await makeRecord();
    const report = await verifyCertificate(record, { fetchJson: chain(record, { fail: "all" }) });
    for (const key of ["found", "pqc", "signer", "revocation"] as CheckKey[]) {
      expect(status(report, key).status).toBe("unknown");
    }
    // Check 2 is computed locally, so it can still pass.
    expect(status(report, "unchanged").status).toBe("pass");
    expect(report.outcome.kind).toBe("unknown");
  });

  it("a failed revocation search alone gives 'unknown', not 'valid'", async () => {
    const record = await makeRecord();
    const report = await verifyCertificate(record, { fetchJson: chain(record, { fail: "search" }) });
    expect(statuses(report).slice(0, 4)).toEqual(["pass", "pass", "pass", "pass"]);
    expect(status(report, "revocation").status).toBe("unknown");
    expect(report.outcome).toEqual({ kind: "unknown", unchecked: ["Not revoked"] });
  });

  it("an HTTP error from QoreChain is 'unknown', not a pass", async () => {
    const record = await makeRecord();
    const fetchJson: FetchJson = async (path) =>
      path.startsWith("/cosmos/tx/v1beta1/txs/") ? { status: 502, body: null } : chain(record)(path);
    const report = await verifyCertificate(record, { fetchJson });
    expect(status(report, "found").status).toBe("unknown");
    expect(report.outcome.kind).toBe("unknown");
  });
});

describe("certificate file", () => {
  it("rejects files that aren't Credora certificate files", () => {
    expect(parseCertificateFile("not json")).toEqual({ ok: false, error: "This file isn't valid JSON." });
    expect(parseCertificateFile(JSON.stringify({ format: "other" }))).toMatchObject({ ok: false });
    expect(parseCertificateFile(JSON.stringify({ format: "credora-certificate-1" }))).toMatchObject({ ok: false });
  });

  it("round-trips through build and parse", async () => {
    const record = await makeRecord();
    const parsed = parseCertificateFile(JSON.stringify(buildCertificateFile(record)));
    expect(parsed).toMatchObject({
      ok: true,
      record: { source: "file", certId: record.certId, issueTx: ISSUE_TX, issuerPqcPubkeySha256: KEY_SHA },
    });
    if (parsed.ok) expect(parsed.record.payload).toEqual(record.payload satisfies CertificatePayload);
  });
});
