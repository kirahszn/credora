import { neon } from "@neondatabase/serverless";

import type { Claim, ClaimStatus } from "../../src/lib/claimRules.js";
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
  to_char(decided_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS decided_at`;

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
  };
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
