import { neon } from "@neondatabase/serverless";

import type { Certificate, Claim, ClaimStatus } from "../../src/lib/claimRules.js";
import type { Category } from "../../src/lib/canonical.js";
import { HttpError } from "./http.js";

type Sql = ReturnType<typeof neon>;
let client: Sql | null = null;

/**
 * `vercel dev` passes `.env` and the project's Development variables to functions,
 * but not `.env.local`, where `vercel env pull` and our local setup keep DATABASE_URL.
 * Fall back to it locally. On Vercel, DATABASE_URL is set and the file doesn't exist.
 */
function loadLocalEnv(): void {
  if (process.env.DATABASE_URL) return;
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // No .env.local here (deployed, or not a local checkout).
  }
}

export function sql(): Sql {
  loadLocalEnv();
  const url = process.env.DATABASE_URL;
  if (!url) throw new HttpError(500, "The database isn't configured on the server.");
  client ??= neon(url);
  return client;
}

/** Runs a parameterised query and returns plain rows. */
export async function query<T>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await sql().query(text, params)) as T[];
}

/** Dates as YYYY-MM-DD text and timestamps as ISO text, so no timezone shifts. */
export const CLAIM_COLUMNS = `
  claim_hash, holder, issuer, category, title,
  to_char(start_date, 'YYYY-MM-DD') AS start_date,
  to_char(end_date, 'YYYY-MM-DD') AS end_date,
  description, description_hash, status, submit_tx, decision_tx,
  to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
  to_char(decided_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS decided_at,
  (SELECT c.cert_hash FROM certificates c WHERE c.claim_hash = claims.claim_hash) AS cert_hash`;

export type ClaimRow = {
  claim_hash: string;
  holder: string;
  issuer: string;
  category: string;
  title: string;
  start_date: string;
  end_date: string | null;
  description: string;
  description_hash: string;
  status: string;
  submit_tx: string;
  decision_tx: string | null;
  created_at: string;
  decided_at: string | null;
  cert_hash?: string | null;
};

export function toClaim(row: ClaimRow): Claim {
  return {
    claimHash: row.claim_hash,
    holder: row.holder,
    issuer: row.issuer,
    category: row.category as Category,
    title: row.title,
    startDate: row.start_date,
    endDate: row.end_date,
    description: row.description,
    descriptionHash: row.description_hash,
    status: row.status as ClaimStatus,
    submitTx: row.submit_tx,
    decisionTx: row.decision_tx,
    createdAt: row.created_at,
    decidedAt: row.decided_at,
    certHash: row.cert_hash ?? null,
  };
}

const ISO = (column: string, alias = column): string =>
  `to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS ${alias}`;

/** Certificate columns, with timestamps as whole-second UTC ISO text and the height as text. */
export const CERT_COLUMNS = `
  cert_hash, claim_hash, holder, issuer, payload,
  ${ISO("issued_at")}, issue_tx, issue_height::text AS issue_height, ${ISO("issue_block_time")},
  issuer_pqc_pubkey_sha256, revoked, revoke_tx, ${ISO("revoked_at")}, ${ISO("created_at")}`;

export type CertificateRow = {
  cert_hash: string;
  claim_hash: string;
  holder: string;
  issuer: string;
  payload: string;
  issued_at: string;
  issue_tx: string;
  issue_height: string | null;
  issue_block_time: string | null;
  issuer_pqc_pubkey_sha256: string | null;
  revoked: boolean;
  revoke_tx: string | null;
  revoked_at: string | null;
  created_at: string;
};

export function toCertificate(row: CertificateRow): Certificate {
  return {
    certHash: row.cert_hash,
    claimHash: row.claim_hash,
    holder: row.holder,
    issuer: row.issuer,
    payload: row.payload,
    issuedAt: row.issued_at,
    issueTx: row.issue_tx,
    issueHeight: row.issue_height,
    issueBlockTime: row.issue_block_time,
    issuerPqcPubkeySha256: row.issuer_pqc_pubkey_sha256,
    revoked: row.revoked,
    revokeTx: row.revoke_tx,
    revokedAt: row.revoked_at,
    createdAt: row.created_at,
  };
}

export async function findCertificate(certHash: string): Promise<Certificate | null> {
  const rows = await query<CertificateRow>(`SELECT ${CERT_COLUMNS} FROM certificates WHERE cert_hash = $1`, [certHash]);
  return rows[0] ? toCertificate(rows[0]) : null;
}

export async function findCertificateByClaim(claimHash: string): Promise<Certificate | null> {
  const rows = await query<CertificateRow>(`SELECT ${CERT_COLUMNS} FROM certificates WHERE claim_hash = $1`, [
    claimHash,
  ]);
  return rows[0] ? toCertificate(rows[0]) : null;
}

export type ApproveAndIssueRow = {
  certHash: string;
  claimHash: string;
  holder: string;
  issuer: string;
  payload: string;
  issuedAt: string;
  txHash: string;
  height: string | null;
  blockTime: string | null;
  issuerPqcPubkeySha256: string;
};

/**
 * In ONE statement (so atomically): flip the claim from pending to approved and insert
 * its certificate. Returns null when the claim was no longer pending (nothing written).
 */
export async function approveAndInsertCertificate(row: ApproveAndIssueRow): Promise<Certificate | null> {
  const rows = await query<CertificateRow>(
    `WITH approved AS (
       UPDATE claims
          SET status = 'approved', decision_tx = $7, decided_at = now()
        WHERE claim_hash = $2 AND status = 'pending'
        RETURNING claim_hash
     ), inserted AS (
       INSERT INTO certificates
         (cert_hash, claim_hash, holder, issuer, payload, issued_at, issue_tx,
          issue_height, issue_block_time, issuer_pqc_pubkey_sha256)
       SELECT $1, approved.claim_hash, $3, $4, $5, $6::timestamptz, $7, $8::bigint, $9::timestamptz, $10
         FROM approved
       RETURNING *
     )
     SELECT ${CERT_COLUMNS} FROM inserted`,
    [
      row.certHash,
      row.claimHash,
      row.holder,
      row.issuer,
      row.payload,
      row.issuedAt,
      row.txHash,
      row.height,
      row.blockTime,
      row.issuerPqcPubkeySha256,
    ],
  );
  return rows[0] ? toCertificate(rows[0]) : null;
}

/**
 * In ONE statement: mark the certificate revoked and its claim 'revoked'. The certificate row is
 * never deleted. Returns null when it was already revoked (nothing written).
 */
export async function revokeCertificateRow(certHash: string, txHash: string, revokedAt: string | null): Promise<Certificate | null> {
  const rows = await query<CertificateRow>(
    `WITH revoked AS (
       UPDATE certificates
          SET revoked = true, revoke_tx = $2, revoked_at = COALESCE($3::timestamptz, now())
        WHERE cert_hash = $1 AND revoked = false
        RETURNING *
     ), claim AS (
       UPDATE claims SET status = 'revoked'
        WHERE claim_hash IN (SELECT claim_hash FROM revoked)
        RETURNING claim_hash
     )
     SELECT ${CERT_COLUMNS} FROM revoked`,
    [certHash, txHash, revokedAt],
  );
  return rows[0] ? toCertificate(rows[0]) : null;
}

export async function findClaim(claimHash: string): Promise<Claim | null> {
  const rows = await query<ClaimRow>(`SELECT ${CLAIM_COLUMNS} FROM claims WHERE claim_hash = $1`, [claimHash]);
  return rows[0] ? toClaim(rows[0]) : null;
}

/** Postgres unique-violation details, if `error` is one. */
export function uniqueViolation(error: unknown): { constraint: string } | null {
  if (error && typeof error === "object" && (error as { code?: unknown }).code === "23505") {
    return { constraint: String((error as { constraint?: unknown }).constraint ?? "") };
  }
  return null;
}
