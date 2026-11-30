/** Typed client for the Credora API (/api/*). */
import type { Category } from "./canonical.js";
import type { Certificate, Claim, ClaimFieldErrors } from "./claimRules.js";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields?: ClaimFieldErrors,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: { accept: "application/json", ...(init?.body ? { "content-type": "application/json" } : {}) },
    });
  } catch {
    throw new ApiError(0, "Couldn't reach the Credora server. Check your connection and try again.");
  }

  const isJson = (res.headers.get("content-type") ?? "").includes("application/json");
  if (!isJson) {
    throw new ApiError(
      res.status,
      "The Credora API isn't available here. When developing locally, run `pnpm dev:full` instead of `pnpm dev`.",
    );
  }
  const body = (await res.json().catch(() => null)) as (T & { error?: string; fields?: ClaimFieldErrors }) | null;
  if (!res.ok) {
    throw new ApiError(res.status, body?.error ?? `The request failed (HTTP ${res.status}).`, body?.fields);
  }
  return body as T;
}

export type CreateClaimBody = {
  holder: string;
  issuer: string;
  category: Category;
  title: string;
  startDate: string;
  endDate: string | null;
  description: string;
  txHash: string;
};

export async function createClaim(body: CreateClaimBody): Promise<Claim> {
  return (await request<{ claim: Claim }>("/api/claims", { method: "POST", body: JSON.stringify(body) })).claim;
}

export async function listClaims(by: "holder" | "issuer", address: string): Promise<Claim[]> {
  const query = new URLSearchParams({ [by]: address });
  return (await request<{ claims: Claim[] }>(`/api/claims?${query.toString()}`)).claims;
}

/** One claim, or null when it doesn't exist. */
export async function getClaim(claimHash: string): Promise<Claim | null> {
  try {
    return (await request<{ claim: Claim }>(`/api/claims/${encodeURIComponent(claimHash)}`)).claim;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}

export type IssueCertificateBody = { claimHash: string; issuedAt: string; txHash: string };

export async function issueCertificate(body: IssueCertificateBody): Promise<{ certificate: Certificate; claim: Claim }> {
  return request<{ certificate: Certificate; claim: Claim }>("/api/certificates", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function listCertificates(by: "holder" | "issuer", address: string): Promise<Certificate[]> {
  const query = new URLSearchParams({ [by]: address });
  return (await request<{ certificates: Certificate[] }>(`/api/certificates?${query.toString()}`)).certificates;
}

export type CertificateWithDescription = { certificate: Certificate; description: string | null };

/** One certificate, or null when it doesn't exist. */
export async function getCertificate(certHash: string): Promise<CertificateWithDescription | null> {
  try {
    return await request<CertificateWithDescription>(`/api/certificates/${encodeURIComponent(certHash)}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) return null;
    throw error;
  }
}

export type Stats = { certificatesIssued: number; certificatesRevoked: number; claimsSubmitted: number };

/** Read-only counts from Credora's database. */
export async function getStats(): Promise<Stats> {
  return request<Stats>("/api/stats");
}

export async function revokeCertificate(certHash: string, txHash: string): Promise<Certificate> {
  return (
    await request<{ certificate: Certificate }>(`/api/certificates/${encodeURIComponent(certHash)}/revoke`, {
      method: "POST",
      body: JSON.stringify({ txHash }),
    })
  ).certificate;
}

export async function rejectClaim(claimHash: string, txHash: string): Promise<Claim> {
  return (
    await request<{ claim: Claim }>(`/api/claims/${encodeURIComponent(claimHash)}/reject`, {
      method: "POST",
      body: JSON.stringify({ txHash }),
    })
  ).claim;
}
