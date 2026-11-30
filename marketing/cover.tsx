/**
 * The 1600x900 hackathon cover, drawn with the app's own components, fonts and dark tokens.
 * Data comes from render.ts: the real demo certificate from Credora's API and the result of the
 * app's own five checks run live against QoreChain. Nothing here is invented.
 */
import { createRoot } from "react-dom/client";

import "@fontsource/geist-sans/latin-400.css";
import "@fontsource/geist-sans/latin-500.css";
import "@fontsource/geist-sans/latin-600.css";
import "@fontsource/geist-mono/latin-400.css";
import "../src/index.css";

import { CertificateDocument } from "../src/components/CertificateDocument.js";
import { CheckIcon } from "../src/components/Icons.js";
import { SealMark } from "../src/components/SealMark.js";
import type { CertificateWithDescription } from "../src/lib/api.js";
import { categoryLabel, parsePayload } from "../src/lib/certificateView.js";
import { formatDate, formatDateRange } from "../src/lib/format.js";

export type CoverData = { api: CertificateWithDescription; passed: number; total: number };

declare global {
  interface Window {
    __COVER__?: CoverData;
    __COVER_READY__?: boolean;
  }
}

function Cover({ data }: { data: CoverData }): JSX.Element {
  const c = data.api.certificate;
  const payload = parsePayload(c);
  if (!payload) throw new Error("The demo certificate's payload couldn't be read.");

  return (
    <div className="relative flex h-[900px] w-[1600px] items-center overflow-hidden bg-canvas px-24 text-ink">
      {/* Left: mark, headline, one line, network. */}
      <div className="flex w-[640px] shrink-0 flex-col">
        <div className="flex items-center gap-4">
          <SealMark size={60} />
          <span className="text-[2.75rem] leading-none font-semibold tracking-tight">Credora</span>
        </div>
        <h1 className="mt-16 text-[5.5rem] leading-[1.02] font-semibold tracking-tight">Prove what you've done.</h1>
        <p className="mt-8 max-w-none text-[1.875rem] leading-snug text-secondary">
          Credentials signed with post-quantum keys and verified on QoreChain.
        </p>
        <p className="mt-12 flex items-center gap-3 text-[1.375rem] text-muted">
          <span aria-hidden="true" className="size-3 rounded-full bg-verified" />
          Built on QoreChain testnet
        </p>
      </div>

      {/* Right: the real certificate, with the live check result overlapping its lower edge. */}
      <div className="relative ml-auto w-[760px] shrink-0">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-40 bg-[radial-gradient(closest-side,rgb(139_92_246/0.06),transparent)]"
        />
        <div className="relative">
          <CertificateDocument
            seed={c.certHash}
            holder={payload.holder}
            issuer={payload.issuer}
            title={payload.title}
            category={categoryLabel(payload)}
            dates={formatDateRange(payload.start_date, payload.end_date)}
            issuedAt={formatDate(payload.issued_at)}
            certificateId={c.certHash}
          />
          <div className="absolute -bottom-7 left-10 inline-flex items-center gap-3 rounded-full border border-verified/40 bg-verified-tint px-6 py-3 text-[1.5rem] font-medium text-verified shadow-popover">
            <CheckIcon size={24} />
            Valid credential · {data.passed} of {data.total} checks
          </div>
        </div>
      </div>
    </div>
  );
}

const data = window.__COVER__;
if (!data) throw new Error("No cover data: open this page through marketing/render.ts.");
createRoot(document.getElementById("cover")!).render(<Cover data={data} />);
// Fonts and the certificate's engraving (sized after layout) need a moment before the screenshot.
void document.fonts.ready.then(() => setTimeout(() => (window.__COVER_READY__ = true), 600));
