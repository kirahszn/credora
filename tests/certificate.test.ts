import { describe, expect, it } from "vitest";

import {
  canonicalCertificateString,
  digestCertificate,
  isIssuedAt,
  issueMemo,
  revokeMemo,
  sha256Hex,
  toIssuedAt,
  type CertifiableClaim,
} from "../src/lib/canonical.js";
import { checkIssueTime } from "../api/_lib/issueCertificate.js";
import { qorAddress } from "./fixtures.js";

const CLAIM: CertifiableClaim = {
  claimHash: "a".repeat(64),
  holder: qorAddress(1),
  issuer: qorAddress(2),
  category: "work",
  title: "Frontend Engineer",
  startDate: "2025-01-01",
  endDate: "2026-10-31",
  descriptionHash: "b".repeat(64),
};
const ISSUED_AT = "2026-11-29T12:00:00Z";

describe("certificate payload", () => {
  it("serialises with the fixed key order", async () => {
    const { canonical, payload } = await digestCertificate(CLAIM, ISSUED_AT);
    expect(canonical).toBe(
      `{"v":"credora-cert-1","chain":"qorechain-diana","claim_hash":"${"a".repeat(64)}",` +
        `"holder":"${CLAIM.holder}","issuer":"${CLAIM.issuer}","category":"work","title":"Frontend Engineer",` +
        `"start_date":"2025-01-01","end_date":"2026-10-31","description_hash":"${"b".repeat(64)}",` +
        `"issued_at":"2026-11-29T12:00:00Z"}`,
    );
    expect(canonicalCertificateString(payload)).toBe(canonical);
  });

  it("writes a missing end date as null", async () => {
    const { canonical } = await digestCertificate({ ...CLAIM, endDate: null }, ISSUED_AT);
    expect(canonical).toContain('"end_date":null');
  });

  it("is deterministic", async () => {
    const a = await digestCertificate(CLAIM, ISSUED_AT);
    const b = await digestCertificate({ ...CLAIM }, ISSUED_AT);
    expect(a.certHash).toBe(b.certHash);
    expect(a.certHash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.certHash).toBe(await sha256Hex(a.canonical));
  });

  const changes: [string, Partial<CertifiableClaim>, string?][] = [
    ["claim hash", { claimHash: "c".repeat(64) }],
    ["holder", { holder: qorAddress(3) }],
    ["issuer", { issuer: qorAddress(4) }],
    ["category", { category: "education" }],
    ["title", { title: "Frontend engineer" }],
    ["start date", { startDate: "2025-01-02" }],
    ["end date", { endDate: "2026-11-01" }],
    ["end date to ongoing", { endDate: null }],
    ["description hash", { descriptionHash: "d".repeat(64) }],
    ["issued at", {}, "2026-11-29T12:00:01Z"],
  ];

  it.each(changes)("changes when the %s changes", async (_name, change, issuedAt) => {
    const a = await digestCertificate(CLAIM, ISSUED_AT);
    const b = await digestCertificate({ ...CLAIM, ...change }, issuedAt ?? ISSUED_AT);
    expect(b.certHash).not.toBe(a.certHash);
  });

  it("builds issue and revoke memos within 256 bytes", () => {
    const h = "e".repeat(64);
    expect(issueMemo(h)).toBe(`credora:v1:issue:${h}`);
    expect(revokeMemo(h)).toBe(`credora:v1:revoke:${h}`);
    expect(new TextEncoder().encode(revokeMemo(h)).length).toBeLessThanOrEqual(256);
  });
});

describe("issuedAt", () => {
  it.each(["2026-11-29T12:00:00Z", "2024-02-29T23:59:59Z"])("accepts %s", (value) => {
    expect(isIssuedAt(value)).toBe(true);
  });

  it.each([
    ["milliseconds", "2026-11-29T12:00:00.000Z"],
    ["offset instead of Z", "2026-11-29T12:00:00+00:00"],
    ["no seconds", "2026-11-29T12:00Z"],
    ["invalid date", "2026-02-30T12:00:00Z"],
    ["invalid hour", "2026-11-29T25:00:00Z"],
    ["date only", "2026-11-29"],
    ["not a string", 1764417600],
  ])("rejects %s", (_name, value) => {
    expect(isIssuedAt(value)).toBe(false);
  });

  it("toIssuedAt truncates to whole seconds in UTC", () => {
    expect(toIssuedAt(new Date("2026-11-29T12:00:00.987Z"))).toBe("2026-11-29T12:00:00Z");
    expect(isIssuedAt(toIssuedAt())).toBe(true);
  });
});

describe("checkIssueTime", () => {
  it("accepts up to 10 minutes either side of the block time", () => {
    expect(checkIssueTime(ISSUED_AT, "2026-11-29T12:00:30Z")).toBeNull();
    expect(checkIssueTime(ISSUED_AT, "2026-11-29T12:10:00Z")).toBeNull();
    expect(checkIssueTime(ISSUED_AT, "2026-11-29T11:50:00Z")).toBeNull();
  });

  it("rejects more than 10 minutes away", () => {
    expect(checkIssueTime(ISSUED_AT, "2026-11-29T12:10:01Z")).toMatch(/more than 10 minutes/);
    expect(checkIssueTime(ISSUED_AT, "2026-11-29T11:49:59Z")).toMatch(/more than 10 minutes/);
  });

  it("rejects a missing or unreadable block time", () => {
    expect(checkIssueTime(ISSUED_AT, undefined)).toMatch(/didn't return the block time/);
    expect(checkIssueTime(ISSUED_AT, "yesterday")).toMatch(/unreadable/);
  });
});
