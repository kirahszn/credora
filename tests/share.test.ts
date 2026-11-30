import { describe, expect, it } from "vitest";

import { normalizeBaseUrl, qrDataUrl, resolveBaseUrl as publicBaseUrl, verificationLink } from "../src/lib/share.js";

const ID = "c8c54a229c8f28bd1307c41b7d4e5a200ffbac99d4f24fbb13edc179a1375ffc";

describe("verification link", () => {
  it("builds {base}/verify/{certId}", () => {
    expect(verificationLink(ID, "https://credora-tau.vercel.app")).toBe(`https://credora-tau.vercel.app/verify/${ID}`);
  });

  it("tolerates trailing slashes and normalises the ID", () => {
    expect(verificationLink(` ${ID.toUpperCase()} `, "https://credora-tau.vercel.app///")).toBe(
      `https://credora-tau.vercel.app/verify/${ID}`,
    );
  });

  it("prefers VITE_PUBLIC_URL and falls back to the page origin", () => {
    expect(publicBaseUrl("https://credora-tau.vercel.app/", "http://localhost:3000")).toBe("https://credora-tau.vercel.app");
    expect(publicBaseUrl(undefined, "http://localhost:3000")).toBe("http://localhost:3000");
    expect(publicBaseUrl("", "http://localhost:3000")).toBe("http://localhost:3000");
    expect(publicBaseUrl("not a url", "http://localhost:3000")).toBe("http://localhost:3000");
    expect(publicBaseUrl("javascript:alert(1)", "http://localhost:3000")).toBe("http://localhost:3000");
  });

  it("keeps a base path if the site is served under one", () => {
    expect(normalizeBaseUrl("https://example.org/credora/")).toBe("https://example.org/credora");
  });
});

describe("QR code", () => {
  it("encodes the link as a PNG data URL", async () => {
    const url = await qrDataUrl(verificationLink(ID, "https://credora-tau.vercel.app"));
    expect(url).toMatch(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/);
  });

  it("is deterministic for the same link", async () => {
    const link = verificationLink(ID, "https://credora-tau.vercel.app");
    expect(await qrDataUrl(link)).toBe(await qrDataUrl(link));
    expect(await qrDataUrl(link)).not.toBe(await qrDataUrl(`${link}0`));
  });
});
