import { describe, expect, it } from "vitest";

import {
  canonicalClaimString,
  claimMemo,
  digestClaim,
  rejectMemo,
  sha256Hex,
  type ClaimFields,
} from "../src/lib/canonical.js";
import { qorAddress } from "./fixtures.js";

const BASE: ClaimFields = {
  holder: qorAddress(1),
  issuer: qorAddress(2),
  category: "work",
  title: "Frontend Engineer",
  startDate: "2025-01-01",
  endDate: "2026-10-31",
  description: "Built and shipped the verification flow for Credora.",
};

describe("sha256Hex", () => {
  it("matches the standard test vectors", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(await sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });

  it("hashes UTF-8 bytes", async () => {
    expect(await sha256Hex("é")).toBe(await sha256Hex("é"));
    expect(await sha256Hex("é")).not.toBe(await sha256Hex("é"));
  });
});

describe("canonical claim", () => {
  it("serialises with the fixed key order and no whitespace", async () => {
    const { canonical, descriptionHash } = await digestClaim(BASE);
    expect(canonical).toBe(
      `{"v":"credora-claim-1","chain":"qorechain-diana","holder":"${BASE.holder}","issuer":"${BASE.issuer}",` +
        `"category":"work","title":"Frontend Engineer","start_date":"2025-01-01","end_date":"2026-10-31",` +
        `"description_hash":"${descriptionHash}"}`,
    );
    expect(descriptionHash).toBe(await sha256Hex(BASE.description));
  });

  it("writes a missing end date as null", async () => {
    const { canonical } = await digestClaim({ ...BASE, endDate: null });
    expect(canonical).toContain('"end_date":null');
    expect((await digestClaim({ ...BASE, endDate: "" })).canonical).toBe(canonical);
  });

  it("is deterministic", async () => {
    const a = await digestClaim(BASE);
    const b = await digestClaim({ ...BASE });
    expect(a.claimHash).toBe(b.claimHash);
    expect(a.claimHash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.claimHash).toBe(await sha256Hex(canonicalClaimString(a.claim, a.descriptionHash)));
  });

  it("trims title and description, and lowercases addresses, before hashing", async () => {
    const a = await digestClaim(BASE);
    const b = await digestClaim({
      ...BASE,
      title: `  ${BASE.title}\n`,
      description: `\t${BASE.description}  `,
      holder: ` ${BASE.holder.toUpperCase()} `,
    });
    expect(b.claimHash).toBe(a.claimHash);
  });

  const changes: [string, Partial<ClaimFields>][] = [
    ["holder", { holder: qorAddress(3) }],
    ["issuer", { issuer: qorAddress(4) }],
    ["category", { category: "education" }],
    ["title", { title: "Frontend engineer" }],
    ["start date", { startDate: "2025-01-02" }],
    ["end date", { endDate: "2026-11-01" }],
    ["end date to ongoing", { endDate: null }],
    ["description", { description: `${BASE.description}!` }],
  ];

  it.each(changes)("changes when the %s changes", async (_name, change) => {
    const a = await digestClaim(BASE);
    const b = await digestClaim({ ...BASE, ...change });
    expect(b.claimHash).not.toBe(a.claimHash);
  });
});

describe("memo builders", () => {
  const hash = "a".repeat(64);
  it("builds claim and reject memos", () => {
    expect(claimMemo(hash)).toBe(`credora:v1:claim:${hash}`);
    expect(rejectMemo(hash)).toBe(`credora:v1:reject:${hash}`);
  });
  it("stays within the 256-byte memo limit", () => {
    expect(new TextEncoder().encode(rejectMemo(hash)).length).toBeLessThanOrEqual(256);
  });
});
