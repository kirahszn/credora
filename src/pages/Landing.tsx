import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";

import { CertificateDocument } from "../components/CertificateDocument.js";
import { CheckIcon } from "../components/Icons.js";
import { Spinner } from "../components/Spinner.js";
import { DEMO_CERTIFICATES } from "../content/evidence.js";
import { CheckCertificateForm } from "../features/CheckCertificateForm.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { getCertificate } from "../lib/api.js";
import { CATEGORY_LABELS } from "../lib/canonical.js";
import { dateOrNull, recordFromApi } from "../lib/certificateView.js";
import { formatDate, formatDateRange } from "../lib/format.js";
import { latestBlockHeight, lcdFetchJson } from "../lib/lcd.js";
import { isCertificatePayload, verifyCertificate } from "../lib/verify.js";
import { Container } from "./landing/parts.js";
import { Audiences, ClosingCta, Faq, HowItWorks, PostQuantum, Problem, TryIt } from "./landing/Sections.js";

// Real Stage 3 testnet tx hash, used only as the engraving seed for the specimen fallback.
const SPECIMEN_SEED = "BA84C602CF29AA463376972B09190756E8DC9A6F38D9FD9F9CEDFFFF674F07EA";
const BLOCK_REFRESH_MS = 6000;

/* ---------- The real demo certificate, checked live ---------- */

/** Loads the valid demo certificate through the API and runs the same five checks as /verify. */
function useDemoCertificate() {
  const id = DEMO_CERTIFICATES.valid;
  const recordState = useAsync(
    id
      ? async () => {
          const api = await getCertificate(id);
          return api ? recordFromApi(api) : null;
        }
      : null,
    [id],
  );
  const record = recordState.data ?? null;
  const reportState = useAsync(record ? () => verifyCertificate(record, { fetchJson: lcdFetchJson }) : null, [record]);
  const payload = record && isCertificatePayload(record.payload) ? record.payload : null;
  return {
    loading: recordState.loading,
    record,
    payload,
    report: reportState.loading ? null : (reportState.data ?? null),
  };
}

type Demo = ReturnType<typeof useDemoCertificate>;

function DemoDocument({ demo }: { demo: Demo }): JSX.Element {
  const { loading, record, payload, report } = demo;

  if (loading) {
    return (
      <div
        role="status"
        className="paper flex aspect-[4/5] flex-col items-center justify-center gap-3 border border-line-strong bg-doc-paper text-sm text-doc-muted shadow-certificate sm:aspect-[1.414/1]"
      >
        <Spinner size={22} />
        Loading the demo certificate
      </div>
    );
  }

  if (!record || !payload) {
    // The API or the record isn't available: show a clearly marked specimen instead.
    return (
      <CertificateDocument
        specimen
        seed={SPECIMEN_SEED}
        holder="qor1…specimen"
        issuer="qor1…specimen"
        title="Frontend Engineer"
        category="Work experience"
        dates="Jan 2025 – Oct 2026"
      />
    );
  }

  const revoked = report?.outcome.kind === "revoked";
  return (
    <CertificateDocument
      seed={record.certId}
      holder={payload.holder}
      issuer={payload.issuer}
      title={payload.title}
      category={CATEGORY_LABELS[payload.category]}
      dates={formatDateRange(payload.start_date, payload.end_date)}
      issuedAt={formatDate(payload.issued_at)}
      certificateId={record.certId}
      revoked={revoked}
      revokedOn={report?.outcome.kind === "revoked" ? dateOrNull(report.outcome.revokedAt) : null}
    />
  );
}

/** "Valid credential · 5 of 5 checks", only once a live check has actually passed. */
function DemoBadge({ demo }: { demo: Demo }): JSX.Element | null {
  const { record, report } = demo;
  if (!record || !report || report.outcome.kind !== "valid") return null;
  const passed = report.checks.filter((c) => c.status === "pass").length;
  return (
    <Link
      to={`/verify/${record.certId}`}
      className="inline-flex min-h-9 items-center gap-2 rounded-full border border-verified/30 bg-verified-tint px-3.5 text-sm font-medium text-verified no-underline hover:border-verified/60"
    >
      <CheckIcon size={14} />
      Valid credential · {passed} of {report.checks.length} checks
      <span className="sr-only">, checked live on QoreChain testnet. Open the verification report.</span>
    </Link>
  );
}

/** "Live on QoreChain testnet · block n", hidden entirely when the latest block can't be read. */
function LiveLine(): JSX.Element | null {
  const [block, setBlock] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    const read = async (): Promise<void> => {
      const height = await latestBlockHeight();
      if (active && height !== null) setBlock(height);
    };
    void read();
    const id = window.setInterval(() => void read(), BLOCK_REFRESH_MS);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);
  if (block === null) return null;
  return (
    <p className="flex items-baseline gap-2 text-sm text-secondary">
      <span aria-hidden="true" className="size-2 shrink-0 translate-y-[-1px] rounded-full bg-verified" />
      <span>
        Live on QoreChain testnet · latest block{" "}
        <span className="font-mono tabular-nums">{block.toLocaleString("en-GB")}</span>
      </span>
    </p>
  );
}

/* ---------- 1. Hero ---------- */

// The document column is wide enough (≥ 36rem at 1280px) for the landscape certificate layout.
const HERO_GRID = "grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-14";

function Hero(): JSX.Element {
  const demo = useDemoCertificate();
  return (
    <>
      <section aria-labelledby="hero-heading" className="relative isolate overflow-x-clip">
        {/* The black band stops short of the bottom, so the certificate overlaps its edge. */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 bottom-16 -z-10 bg-band lg:bottom-24" />
        <Container className={`${HERO_GRID} pt-12 sm:pt-16 lg:pt-20`}>
          <div className="flex min-w-0 flex-col gap-6 lg:self-center lg:pb-36">
            <h1 id="hero-heading" className="text-4xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-5xl">
              Prove what you've done.
            </h1>
            <p className="max-w-[60ch] text-lg text-secondary">
              Credora turns a confirmed achievement into a certificate signed with a post-quantum key and recorded on
              QoreChain. Anyone can check it in seconds, without an account.
            </p>
            <CheckCertificateForm buttonLabel="Check a credential" onDark />
            <p>
              <Link
                to="/credentials/new"
                className="inline-flex min-h-11 items-center font-medium text-violet-on-black hover:text-ink"
              >
                Submit an experience
              </Link>
            </p>
          </div>
          <div className="relative min-w-0 lg:self-end">
            {/* The only glow on the site: a very faint violet halo behind the certificate (6%). */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-16 -z-10 bg-[radial-gradient(closest-side,rgb(139_92_246/0.06),transparent)]"
            />
            <DemoDocument demo={demo} />
          </div>
        </Container>
      </section>
      <Container className={`${HERO_GRID} mt-4 gap-y-3`}>
        <div className="order-2 lg:order-1">
          <LiveLine />
        </div>
        <div className="order-1 min-h-9 lg:order-2">
          <DemoBadge demo={demo} />
        </div>
      </Container>
    </>
  );
}

/** In-page anchors (e.g. the top bar's "How it works" link to /#how-it-works). */
function useScrollToHash(): void {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    el?.scrollIntoView({ block: "start" });
  }, [hash]);
}

export function Landing(): JSX.Element {
  useDocumentTitle(null);
  useScrollToHash();

  return (
    <div className="flex flex-col">
      <Hero />
      <Container className="flex flex-col gap-24 pt-24 pb-24 sm:gap-32 sm:pt-32">
        <Problem />
        <HowItWorks />
        <Audiences />
        <PostQuantum />
        <TryIt />
        <Faq />
        <ClosingCta />
      </Container>
    </div>
  );
}
