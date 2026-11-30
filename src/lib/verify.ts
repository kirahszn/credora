/**
 * Independent certificate verification. Everything that can be checked against QoreChain is
 * checked against QoreChain (through `fetchJson`, the browser's /lcd proxy); our database is only
 * the source of the certificate record, which check 2 re-hashes so it can't be trusted blindly.
 * Pure: all I/O is injected. A network problem gives "unknown", never a pass.
 */
import {
  CERT_VERSION,
  CLAIM_CHAIN,
  HASH_PATTERN,
  canonicalCertificateString,
  isCategory,
  isIssuedAt,
  issueMemo,
  revokeMemo,
  sha256Hex,
  type CertificatePayload,
} from "./canonical.js";
import { formatDate } from "./format.js";

export const MLDSA87_SIGNATURE_BYTES = 4627;
const MSG_SEND = "/cosmos.bank.v1beta1.MsgSend";

export type CheckStatus = "pass" | "fail" | "unknown";
export type CheckKey = "found" | "unchanged" | "pqc" | "signer" | "revocation";
export type Evidence = { label: string; value: string; kind: "hash" | "address" | "text" };

export type VerifyCheck = {
  key: CheckKey;
  status: CheckStatus;
  title: string;
  explanation: string;
  evidence: Evidence[];
};

export type CertificateRecord = {
  source: "api" | "file";
  certId: string;
  payload: CertificatePayload;
  description: string | null;
  issueTx: string;
  issuerPqcPubkeySha256: string | null;
  /** Credora's own revoked flag, when available (from the API). */
  apiRevocation?: { revoked: boolean; revokeTx: string | null; revokedAt: string | null } | null;
};

export type Outcome =
  | { kind: "valid" }
  | { kind: "revoked"; revokedAt: string | null; revokeTx: string | null }
  | { kind: "invalid"; failed: string[] }
  | { kind: "unknown"; unchecked: string[] };

export type VerifyReport = { checks: VerifyCheck[]; outcome: Outcome };

/** GET a QoreChain REST path (e.g. "/cosmos/tx/v1beta1/txs/ABC"). Throws only on network failure. */
export type FetchJson = (path: string) => Promise<{ status: number; body: unknown }>;

export type VerifyDeps = {
  fetchJson: FetchJson;
  /** Revocation search: issuer txs per page and pages to scan (newest first). */
  pageSize?: number;
  maxPages?: number;
};

export const TITLES: Record<CheckKey, string> = {
  found: "Certificate found on QoreChain",
  unchanged: "Contents unchanged since issue",
  pqc: "Post-quantum signature verified by the chain",
  signer: "Signed by the issuer's registered key",
  revocation: "Not revoked",
};

/* ---------- Chain response shapes ---------- */

type Coin = { denom?: string; amount?: string };
type Message = { "@type"?: string; from_address?: string; to_address?: string; amount?: Coin[] };
type TxEvent = { type?: string; attributes?: { key?: string; value?: string }[] };
type TxBody = {
  messages?: Message[];
  memo?: string;
  extension_options?: Record<string, unknown>[];
  non_critical_extension_options?: Record<string, unknown>[];
};
type TxResponse = {
  txhash?: string;
  code?: number;
  height?: string;
  timestamp?: string;
  tx?: { body?: TxBody };
  events?: TxEvent[];
};
type TxLookup = { tx?: { body?: TxBody }; tx_response?: TxResponse };

type ChainTx = { hash: string; code: number; height: string; timestamp: string; body: TxBody; events: TxEvent[] };

type Loaded<T> = { kind: "ok"; value: T } | { kind: "missing"; message: string } | { kind: "error"; message: string };

const lower = (s: string | undefined): string => (s ?? "").trim().toLowerCase();

function toChainTx(response: TxResponse | undefined, body: TxBody | undefined, hash: string): ChainTx | null {
  if (!response) return null;
  const txBody = body ?? response.tx?.body;
  if (!txBody) return null;
  return {
    hash: response.txhash ?? hash,
    code: typeof response.code === "number" ? response.code : -1,
    height: response.height ?? "",
    timestamp: response.timestamp ?? "",
    body: txBody,
    events: response.events ?? [],
  };
}

export function base64ByteLength(b64: string): number {
  const clean = b64.replace(/\s/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 !== 0) return -1;
  const padding = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
  return (clean.length / 4) * 3 - padding;
}

/** ML-DSA-87 signature size, and whether QoreChain recorded a verified hybrid signature for `address`. */
function pqcFacts(tx: ChainTx, address: string): { sigBytes: number; verifiedFor: boolean } {
  const extensions = [...(tx.body.extension_options ?? []), ...(tx.body.non_critical_extension_options ?? [])];
  const pqc = extensions.find((e) => String(e["@type"] ?? "").includes("PQCHybridSignature"));
  const sig = typeof pqc?.["pqc_signature"] === "string" ? (pqc["pqc_signature"] as string) : "";
  const verifiedFor = tx.events.some((event) => {
    if (event.type !== "pqc_hybrid_verify") return false;
    const attr = (k: string): string | undefined => event.attributes?.find((a) => a.key === k)?.value;
    return attr("status") === "verified" && lower(attr("address")) === lower(address);
  });
  return { sigBytes: pqc ? base64ByteLength(sig) : 0, verifiedFor };
}

function sendFacts(tx: ChainTx): { single: boolean; from: string; to: string; uqor: bigint } {
  const messages = tx.body.messages ?? [];
  const msg = messages[0];
  const amount = msg?.amount?.find((c) => c.denom === "uqor")?.amount ?? "0";
  return {
    single: messages.length === 1 && msg?.["@type"] === MSG_SEND,
    from: lower(msg?.from_address),
    to: lower(msg?.to_address),
    uqor: /^\d+$/.test(amount) ? BigInt(amount) : 0n,
  };
}

function when(iso: string | null | undefined): string {
  if (!iso) return "an unknown date";
  const t = Date.parse(iso);
  return Number.isNaN(t) ? iso : formatDate(iso);
}

/* ---------- Loading from QoreChain ---------- */

async function loadTx(fetchJson: FetchJson, hash: string): Promise<Loaded<ChainTx>> {
  if (!/^[0-9a-fA-F]{64}$/.test(hash)) return { kind: "missing", message: "The issue transaction hash isn't valid." };
  try {
    const { status, body } = await fetchJson(`/cosmos/tx/v1beta1/txs/${hash.toUpperCase()}`);
    const notFound = status === 404 || /not found/i.test(JSON.stringify(body ?? ""));
    if (status !== 200) {
      return notFound
        ? { kind: "missing", message: "No transaction with this hash exists on QoreChain." }
        : { kind: "error", message: `QoreChain answered with HTTP ${status}.` };
    }
    const data = body as TxLookup;
    const tx = toChainTx(data.tx_response, data.tx?.body, hash);
    return tx ? { kind: "ok", value: tx } : { kind: "error", message: "QoreChain returned an incomplete transaction." };
  } catch {
    return { kind: "error", message: "QoreChain couldn't be reached." };
  }
}

async function sha256HexOfBytes(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function decodeKey(value: string): Uint8Array | null {
  const text = value.trim();
  if (!text) return null;
  if (/^(?:[0-9a-fA-F]{2})+$/.test(text)) {
    return Uint8Array.from(text.match(/../g) ?? [], (h) => parseInt(h, 16));
  }
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(text) && text.length % 4 === 0) {
    return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  }
  return null;
}

async function loadKeyHash(fetchJson: FetchJson, address: string): Promise<Loaded<string>> {
  try {
    const { status, body } = await fetchJson(`/qorechain/pqc/v1/account/${encodeURIComponent(address)}`);
    if (status !== 200) return { kind: "error", message: `QoreChain answered with HTTP ${status}.` };
    const data = body as { found?: boolean; account?: Record<string, unknown> | null };
    if (!data.found || !data.account) {
      return { kind: "missing", message: "The issuer has no post-quantum key registered on QoreChain." };
    }
    const key = typeof data.account["public_key"] === "string" ? (data.account["public_key"] as string) : "";
    const bytes = decodeKey(key);
    if (!bytes || bytes.length === 0) return { kind: "error", message: "The issuer's registered key couldn't be read." };
    return { kind: "ok", value: await sha256HexOfBytes(bytes) };
  } catch {
    return { kind: "error", message: "QoreChain couldn't be reached." };
  }
}

/* ---------- The five checks ---------- */

function txEvidence(tx: ChainTx): Evidence[] {
  return [
    { label: "Transaction", value: tx.hash.toUpperCase(), kind: "hash" },
    { label: "Block height", value: tx.height || "unknown", kind: "text" },
    { label: "Block time", value: tx.timestamp ? `${tx.timestamp.replace("T", " ").replace("Z", "")} UTC` : "unknown", kind: "text" },
  ];
}

function checkFound(record: CertificateRecord, tx: Loaded<ChainTx>): VerifyCheck {
  const base = { key: "found" as const, title: TITLES.found };
  if (tx.kind === "error") {
    return { ...base, status: "unknown", explanation: `${tx.message} Try again in a moment.`, evidence: [] };
  }
  if (tx.kind === "missing") {
    return {
      ...base,
      status: "fail",
      explanation: tx.message,
      evidence: [{ label: "Issue transaction", value: record.issueTx, kind: "hash" }],
    };
  }
  const t = tx.value;
  if (t.code !== 0) {
    return { ...base, status: "fail", explanation: `The issue transaction failed on QoreChain (code ${t.code}).`, evidence: txEvidence(t) };
  }
  if (t.body.memo !== issueMemo(record.certId)) {
    return {
      ...base,
      status: "fail",
      explanation: "The transaction exists, but its memo doesn't name this certificate.",
      evidence: [...txEvidence(t), { label: "Memo", value: t.body.memo ?? "(none)", kind: "text" }],
    };
  }
  return {
    ...base,
    status: "pass",
    explanation: "QoreChain has a successful transaction whose memo names exactly this certificate ID.",
    evidence: txEvidence(t),
  };
}

/** Shape check for a payload (used for uploaded files, where anything can be in the JSON). */
export function isCertificatePayload(value: unknown): value is CertificatePayload {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    p.v === CERT_VERSION &&
    p.chain === CLAIM_CHAIN &&
    typeof p.claim_hash === "string" &&
    typeof p.holder === "string" &&
    typeof p.issuer === "string" &&
    isCategory(p.category) &&
    typeof p.title === "string" &&
    typeof p.start_date === "string" &&
    (p.end_date === null || typeof p.end_date === "string") &&
    typeof p.description_hash === "string" &&
    isIssuedAt(p.issued_at)
  );
}

async function checkUnchanged(record: CertificateRecord): Promise<VerifyCheck> {
  const base = { key: "unchanged" as const, title: TITLES.unchanged };
  const tampered = "The contents don't match what the issuer signed.";
  if (!HASH_PATTERN.test(record.certId) || !isCertificatePayload(record.payload)) {
    return { ...base, status: "fail", explanation: `${tampered} The certificate data isn't in Credora's format.`, evidence: [] };
  }
  const recomputed = await sha256Hex(canonicalCertificateString(record.payload));
  const evidence: Evidence[] = [
    { label: "Certificate ID", value: record.certId, kind: "hash" },
    { label: "Recomputed fingerprint", value: recomputed, kind: "hash" },
  ];
  if (recomputed !== record.certId) {
    return { ...base, status: "fail", explanation: tampered, evidence };
  }
  if (record.description === null) {
    return {
      ...base,
      status: "fail",
      explanation: "The description is missing, so the full contents can't be checked.",
      evidence,
    };
  }
  const descriptionHash = await sha256Hex(record.description);
  if (descriptionHash !== record.payload.description_hash) {
    return { ...base, status: "fail", explanation: `${tampered} The description was changed.`, evidence };
  }
  return {
    ...base,
    status: "pass",
    explanation: "Re-hashing the certificate's details in your browser gives exactly its certificate ID.",
    evidence,
  };
}

function checkPqc(record: CertificateRecord, tx: Loaded<ChainTx>): VerifyCheck {
  const base = { key: "pqc" as const, title: TITLES.pqc };
  if (tx.kind === "error") return { ...base, status: "unknown", explanation: `${tx.message} Try again in a moment.`, evidence: [] };
  if (tx.kind === "missing") return { ...base, status: "fail", explanation: "There's no issue transaction to check.", evidence: [] };
  const facts = pqcFacts(tx.value, record.payload.issuer);
  const evidence: Evidence[] = [
    { label: "ML-DSA-87 signature", value: facts.sigBytes > 0 ? `${facts.sigBytes} bytes` : "missing", kind: "text" },
  ];
  if (facts.sigBytes !== MLDSA87_SIGNATURE_BYTES) {
    return {
      ...base,
      status: "fail",
      explanation:
        facts.sigBytes === 0
          ? "The issue transaction carries no post-quantum signature."
          : "The post-quantum signature isn't a full ML-DSA-87 signature.",
      evidence,
    };
  }
  if (!facts.verifiedFor) {
    return {
      ...base,
      status: "fail",
      explanation: "QoreChain didn't record a verified hybrid signature from the issuer for this transaction.",
      evidence,
    };
  }
  return {
    ...base,
    status: "pass",
    explanation: "The transaction carries a 4627-byte ML-DSA-87 signature, and QoreChain recorded it as verified for the issuer.",
    evidence: [...evidence, { label: "Verified for", value: record.payload.issuer, kind: "address" }],
  };
}

function checkSigner(record: CertificateRecord, tx: Loaded<ChainTx>, key: Loaded<string>): VerifyCheck {
  const base = { key: "signer" as const, title: TITLES.signer };
  const { issuer, holder } = record.payload;
  const people: Evidence[] = [
    { label: "Issuer", value: issuer, kind: "address" },
    { label: "Holder", value: holder, kind: "address" },
  ];
  if (tx.kind === "error") return { ...base, status: "unknown", explanation: `${tx.message} Try again in a moment.`, evidence: people };
  if (tx.kind === "missing") return { ...base, status: "fail", explanation: "There's no issue transaction to check.", evidence: people };

  const send = sendFacts(tx.value);
  if (!send.single || send.from !== lower(issuer) || send.to !== lower(holder) || send.uqor < 1n) {
    return {
      ...base,
      status: "fail",
      explanation: !send.single
        ? "The issue transaction isn't a single transfer from the issuer to the holder."
        : send.from !== lower(issuer)
          ? "The issue transaction was signed by a different account than the certificate's issuer."
          : "The issue transaction wasn't sent to the certificate's holder.",
      evidence: [...people, { label: "Signed by", value: send.from || "unknown", kind: "address" }],
    };
  }

  if (key.kind === "error") return { ...base, status: "unknown", explanation: `${key.message} Try again in a moment.`, evidence: people };
  if (key.kind === "missing") return { ...base, status: "fail", explanation: key.message, evidence: people };

  const evidence: Evidence[] = [...people, { label: "Registered key fingerprint", value: key.value, kind: "hash" }];
  if (record.issuerPqcPubkeySha256 && record.issuerPqcPubkeySha256.toLowerCase() !== key.value) {
    return {
      ...base,
      status: "fail",
      explanation:
        "Key changed since issue: the issuer's registered post-quantum key is not the one recorded when this certificate was issued.",
      evidence: [...evidence, { label: "Key fingerprint at issue", value: record.issuerPqcPubkeySha256, kind: "hash" }],
    };
  }
  return {
    ...base,
    status: "pass",
    explanation: record.issuerPqcPubkeySha256
      ? "The issuer signed it from their own account, and their registered post-quantum key is the same one recorded at issue."
      : "The issuer signed it from their own account, and has a post-quantum key registered on QoreChain.",
    evidence,
  };
}

type RevocationHit = { hash: string; timestamp: string; height: string };

async function searchRevocation(
  record: CertificateRecord,
  deps: VerifyDeps,
  issueHeight: number | null,
): Promise<Loaded<RevocationHit | null>> {
  const { issuer, holder } = record.payload;
  const memo = revokeMemo(record.certId);
  const pageSize = deps.pageSize ?? 50;
  const maxPages = deps.maxPages ?? 6;
  const query = encodeURIComponent(`message.sender='${issuer}'`);
  try {
    for (let page = 1; page <= maxPages; page++) {
      const { status, body } = await deps.fetchJson(
        `/cosmos/tx/v1beta1/txs?query=${query}&order_by=ORDER_BY_DESC&limit=${pageSize}&page=${page}`,
      );
      if (status !== 200) return { kind: "error", message: `Searching QoreChain failed (HTTP ${status}).` };
      const list = ((body as { tx_responses?: TxResponse[] }).tx_responses ?? []).map((r) => toChainTx(r, undefined, ""));
      for (const tx of list) {
        if (!tx) continue;
        if (tx.code === 0 && tx.body.memo === memo) {
          const send = sendFacts(tx);
          const pqc = pqcFacts(tx, issuer);
          if (send.single && send.from === lower(issuer) && send.to === lower(holder) && pqc.verifiedFor) {
            return { kind: "ok", value: { hash: tx.hash, timestamp: tx.timestamp, height: tx.height } };
          }
        }
        // Newest first: once we're below the issue block, no later revocation can follow.
        if (issueHeight !== null && Number(tx.height) < issueHeight) return { kind: "ok", value: null };
      }
      if (list.length < pageSize) return { kind: "ok", value: null };
    }
    return {
      kind: "error",
      message: `The issuer has too many transactions to search completely (checked the latest ${pageSize * maxPages}).`,
    };
  } catch {
    return { kind: "error", message: "QoreChain couldn't be reached to search for a revocation." };
  }
}

async function checkRevocation(record: CertificateRecord, deps: VerifyDeps, tx: Loaded<ChainTx>): Promise<VerifyCheck> {
  const base = { key: "revocation" as const, title: TITLES.revocation };
  const issueHeight = tx.kind === "ok" && /^\d+$/.test(tx.value.height) ? Number(tx.value.height) : null;
  const chain = await searchRevocation(record, deps, issueHeight);
  const api = record.apiRevocation;

  if (chain.kind === "ok" && chain.value) {
    return {
      ...base,
      status: "fail",
      explanation: `Revoked on ${when(chain.value.timestamp)}. The issuer recorded the revocation on QoreChain.`,
      evidence: [
        { label: "Revoke transaction", value: chain.value.hash.toUpperCase(), kind: "hash" },
        { label: "Block height", value: chain.value.height || "unknown", kind: "text" },
      ],
    };
  }
  if (api?.revoked) {
    return {
      ...base,
      status: "fail",
      explanation: `Revoked on ${when(api.revokedAt)}, according to Credora's records.${
        chain.kind === "ok" ? " The revoke transaction wasn't found in the issuer's recent QoreChain history." : ""
      }`,
      evidence: api.revokeTx ? [{ label: "Revoke transaction", value: api.revokeTx, kind: "hash" }] : [],
    };
  }
  if (chain.kind !== "ok") {
    return { ...base, status: "unknown", explanation: `${chain.message} Try again in a moment.`, evidence: [] };
  }
  return {
    ...base,
    status: "pass",
    explanation: "The issuer's transactions on QoreChain since the issue contain no revocation of this certificate.",
    evidence: [],
  };
}

/* ---------- Outcome ---------- */

export function outcomeOf(checks: VerifyCheck[], record: CertificateRecord): Outcome {
  const core = checks.filter((c) => c.key !== "revocation");
  const revocation = checks.find((c) => c.key === "revocation");
  const failed = core.filter((c) => c.status === "fail").map((c) => c.title);
  if (failed.length > 0) return { kind: "invalid", failed };
  const unchecked = checks.filter((c) => c.status === "unknown").map((c) => c.title);
  if (core.some((c) => c.status === "unknown")) return { kind: "unknown", unchecked };
  if (revocation?.status === "fail") {
    const tx = revocation.evidence.find((e) => e.label === "Revoke transaction")?.value ?? record.apiRevocation?.revokeTx ?? null;
    return { kind: "revoked", revokedAt: record.apiRevocation?.revokedAt ?? null, revokeTx: tx };
  }
  if (revocation?.status === "unknown") return { kind: "unknown", unchecked };
  return { kind: "valid" };
}

export async function verifyCertificate(record: CertificateRecord, deps: VerifyDeps): Promise<VerifyReport> {
  const [tx, key, unchanged] = await Promise.all([
    loadTx(deps.fetchJson, record.issueTx),
    loadKeyHash(deps.fetchJson, record.payload.issuer),
    checkUnchanged(record),
  ]);
  const revocation = await checkRevocation(record, deps, tx);
  const checks = [checkFound(record, tx), unchanged, checkPqc(record, tx), checkSigner(record, tx, key), revocation];
  return { checks, outcome: outcomeOf(checks, record) };
}

/* ---------- Certificate file ---------- */

export const CERT_FILE_FORMAT = "credora-certificate-1";

export type CertificateFile = {
  format: typeof CERT_FILE_FORMAT;
  cert_id: string;
  payload: CertificatePayload;
  description: string | null;
  issue_tx: string;
  issuer_pqc_pubkey_sha256: string | null;
};

export function buildCertificateFile(record: Omit<CertificateRecord, "source" | "apiRevocation">): CertificateFile {
  return {
    format: CERT_FILE_FORMAT,
    cert_id: record.certId,
    payload: record.payload,
    description: record.description,
    issue_tx: record.issueTx,
    issuer_pqc_pubkey_sha256: record.issuerPqcPubkeySha256,
  };
}

/**
 * Reads an uploaded file into a record. Only the outer shape is required here; the payload is
 * taken as given so that check 2 (not this parser) reports any edits.
 */
export function parseCertificateFile(text: string): { ok: true; record: CertificateRecord } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "This file isn't valid JSON." };
  }
  const f = data as Partial<CertificateFile> | null;
  if (!f || typeof f !== "object" || f.format !== CERT_FILE_FORMAT) {
    return { ok: false, error: "This isn't a Credora certificate file." };
  }
  if (typeof f.cert_id !== "string" || typeof f.issue_tx !== "string" || !f.payload || typeof f.payload !== "object") {
    return { ok: false, error: "This certificate file is missing its ID, issue transaction or contents." };
  }
  return {
    ok: true,
    record: {
      source: "file",
      certId: f.cert_id.trim().toLowerCase(),
      payload: f.payload,
      description: typeof f.description === "string" ? f.description : null,
      issueTx: f.issue_tx.trim(),
      issuerPqcPubkeySha256: typeof f.issuer_pqc_pubkey_sha256 === "string" ? f.issuer_pqc_pubkey_sha256 : null,
    },
  };
}
