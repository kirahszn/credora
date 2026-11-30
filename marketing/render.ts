/**
 * Renders marketing/cover.png (1600x900) from marketing/cover.html.
 *
 *   pnpm cover
 *
 * 1. Loads the demo certificate from Credora's production API.
 * 2. Runs the app's own five checks (src/lib/verify.ts) directly against QoreChain testnet REST,
 *    and refuses to render unless the credential is valid, so the "n of 5 checks" chip is real.
 * 3. Serves the page with Vite (the app's config, fonts and tokens) and screenshots it with the
 *    locally installed Chrome through Playwright (no browser download).
 */
import { fileURLToPath } from "node:url";

import { chromium } from "playwright";
import { createServer } from "vite";

import { DEMO_CERTIFICATES } from "../src/content/evidence.js";
import type { CertificateWithDescription } from "../src/lib/api.js";
import { recordFromApi } from "../src/lib/certificateView.js";
import { verifyCertificate, type FetchJson } from "../src/lib/verify.js";

const API = "https://credora-tau.vercel.app/api";
const QORE_REST = "https://api-testnet.qore.host";
const root = fileURLToPath(new URL("..", import.meta.url));
const out = fileURLToPath(new URL("./cover.png", import.meta.url));

const fetchJson: FetchJson = async (path) => {
  const res = await fetch(`${QORE_REST}${path}`, { headers: { accept: "application/json" } });
  return { status: res.status, body: await res.json().catch(() => null) };
};

async function main(): Promise<void> {
  const id = DEMO_CERTIFICATES.valid;
  const res = await fetch(`${API}/certificates/${id}`);
  if (!res.ok) throw new Error(`Couldn't load the demo certificate (${res.status}).`);
  const api = (await res.json()) as CertificateWithDescription;

  const report = await verifyCertificate(recordFromApi(api), { fetchJson });
  const passed = report.checks.filter((c) => c.status === "pass").length;
  const total = report.checks.length;
  if (report.outcome.kind !== "valid") {
    throw new Error(`The demo certificate isn't valid right now (${report.outcome.kind}); not rendering a cover that says it is.`);
  }
  console.log(`Live check: valid, ${passed} of ${total} checks passed.`);

  const server = await createServer({ root, server: { port: 5199, strictPort: true }, logLevel: "error" });
  await server.listen();
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    await page.addInitScript((data) => {
      (window as unknown as { __COVER__: unknown }).__COVER__ = data;
    }, { api, passed, total });
    await page.goto("http://localhost:5199/marketing/cover.html");
    await page.waitForFunction(() => (window as unknown as { __COVER_READY__?: boolean }).__COVER_READY__ === true, null, {
      timeout: 30_000,
    });
    await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 1600, height: 900 } });
    console.log(`Wrote ${out}`);
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
