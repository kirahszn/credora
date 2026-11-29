import { bech32 } from "@scure/base";
import { describe, expect, it } from "vitest";

import { checkQorAddress, isQorAddress, sameAddress } from "../src/lib/address.js";
import { validateClaimInput, type ClaimInput } from "../src/lib/claimRules.js";
import { qorAddress } from "./fixtures.js";

const REAL = "qor15sw3awwp8lr3hdqzcu09v3dfajn3zktk72mn67";

describe("isQorAddress", () => {
  it("accepts real and generated qor addresses", () => {
    expect(isQorAddress(REAL)).toBe(true);
    expect(isQorAddress(qorAddress(7))).toBe(true);
    expect(isQorAddress(`  ${REAL}  `)).toBe(true);
  });

  it("returns the canonical lowercase form", () => {
    expect(checkQorAddress(REAL.toUpperCase())).toEqual({ valid: true, address: REAL });
  });

  it.each([
    ["empty", ""],
    ["bad checksum", `${REAL.slice(0, -1)}${REAL.endsWith("7") ? "8" : "7"}`],
    ["wrong prefix", bech32.encode("cosmos", bech32.toWords(new Uint8Array(20)))],
    ["32-byte payload", bech32.encode("qor", bech32.toWords(new Uint8Array(32)))],
    ["truncated", REAL.slice(0, 30)],
    ["38 lowercase chars but no checksum", `qor1${"a".repeat(38)}`],
    ["mixed case", `${REAL.slice(0, 10)}${REAL.slice(10).toUpperCase()}`],
  ])("rejects %s", (_name, value) => {
    expect(isQorAddress(value)).toBe(false);
  });

  it("compares addresses case-insensitively", () => {
    expect(sameAddress(REAL, REAL.toUpperCase())).toBe(true);
    expect(sameAddress(REAL, qorAddress(1))).toBe(false);
  });
});

describe("validateClaimInput", () => {
  const valid: ClaimInput = {
    holder: qorAddress(1),
    issuer: qorAddress(2),
    category: "work",
    title: "Frontend Engineer",
    startDate: "2025-01-01",
    endDate: null,
    description: "Built and shipped the verification flow.",
  };

  it("accepts a valid claim", () => {
    expect(validateClaimInput(valid)).toEqual({});
  });

  it("rejects the holder as issuer", () => {
    expect(validateClaimInput({ ...valid, issuer: valid.holder }).issuer).toBe("You can't be the issuer of your own claim.");
  });

  it("rejects an invalid issuer address", () => {
    expect(validateClaimInput({ ...valid, issuer: `qor1${"a".repeat(38)}` }).issuer).toMatch(/isn't a valid QoreChain address/);
  });

  it("enforces title and description lengths", () => {
    expect(validateClaimInput({ ...valid, title: "ab" }).title).toBeDefined();
    expect(validateClaimInput({ ...valid, title: "x".repeat(121) }).title).toBeDefined();
    expect(validateClaimInput({ ...valid, description: "too short" }).description).toBeDefined();
    expect(validateClaimInput({ ...valid, description: "x".repeat(2001) }).description).toBeDefined();
  });

  it("checks dates", () => {
    expect(validateClaimInput({ ...valid, startDate: "2025-02-30" }).startDate).toBeDefined();
    expect(validateClaimInput({ ...valid, endDate: "2024-12-31" }).endDate).toBeDefined();
    expect(validateClaimInput({ ...valid, endDate: "2025-01-01" }).endDate).toBeUndefined();
  });

  it("rejects unknown categories", () => {
    expect(validateClaimInput({ ...valid, category: "hobby" }).category).toBeDefined();
  });
});
