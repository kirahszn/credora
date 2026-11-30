import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";

import { CertificateDocument } from "../components/CertificateDocument.js";
import { CheckRow } from "../components/CheckRow.js";
import { CheckIcon } from "../components/Icons.js";
import { CheckCertificateForm } from "../features/CheckCertificateForm.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion.js";
import { LiveStats } from "./landing/LiveStats.js";
import { Audiences, ClosingCta, Faq, Problem, Proves, TryIt, UnderTheHood } from "./landing/Sections.js";

// Real Stage 3 testnet tx hash, used only as the engraving seed for the specimen.
const SPECIMEN_SEED = "BA84C602CF29AA463376972B09190756E8DC9A6F38D9FD9F9CEDFFFF674F07EA";

const EXAMPLE_CHECKS = [
  { label: "Certificate found on QoreChain", explanation: "A record with this ID exists on the chain." },
  { label: "Contents unchanged since issue", explanation: "The details match the fingerprint recorded at issue." },
  {
    label: "Post-quantum signature verified by the chain",
    explanation: "QoreChain checked the ML-DSA-87 signature when the record was written.",
  },
  {
    label: "Signed by the issuer's registered key",
    explanation: "The signing key is the one registered to the issuer's address.",
  },
  { label: "Not revoked", explanation: "The issuer hasn't withdrawn this certificate." },
];

const STEPS = [
  { title: "Submit", body: "You describe the experience and name who can confirm it." },
  { title: "Approve", body: "The issuer reviews it and approves from their QoreX wallet." },
  { title: "Record", body: "The approval is signed twice — classical and ML-DSA-87 — and written to QoreChain." },
  { title: "Verify", body: "Anyone opens the link or scans the QR code and sees each check pass or fail." },
];

/** The single page-load moment: the example checks tick in sequence. */
function useTickedCount(total: number): number {
  const reduced = usePrefersReducedMotion();
  const [ticked, setTicked] = useState(reduced ? total : 0);

  useEffect(() => {
    if (reduced) {
      setTicked(total);
      return;
    }
    setTicked(0);
    let count = 0;
    const id = window.setInterval(() => {
      count += 1;
      setTicked(count);
      if (count >= total) window.clearInterval(id);
    }, 450);
    return () => window.clearInterval(id);
  }, [reduced, total]);

  return ticked;
}

function ExampleChecks(): JSX.Element {
  const ticked = useTickedCount(EXAMPLE_CHECKS.length);
  return (
    <section aria-labelledby="example-checks" className="rounded-panel border border-line bg-surface px-5 py-4">
      <h2 id="example-checks" className="text-sm font-medium text-ink-muted">
        Example: what someone checking a certificate sees
      </h2>
      <ul className="mt-1 divide-y divide-line">
        {EXAMPLE_CHECKS.map((check, i) => (
          <CheckRow
            key={check.label}
            status={i < ticked ? "pass" : "pending"}
            label={check.label}
            explanation={i < ticked ? check.explanation : "Checking…"}
          />
        ))}
      </ul>
    </section>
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
    <div className="flex flex-col gap-24 sm:gap-32">
      <section aria-label="Introduction" className="grid items-start gap-12 lg:grid-cols-2 lg:gap-16">
        <div className="flex min-w-0 flex-col gap-6 lg:pt-10">
          <h1 className="text-3xl font-semibold sm:text-4xl">Prove what you've done.</h1>
          <p className="text-lg text-ink-muted">
            Credora turns a confirmed achievement into a certificate signed with a post-quantum key and recorded on
            QoreChain. Anyone can check it in seconds, without an account.
          </p>
          <CheckCertificateForm />
          <p>
            <Link to="/credentials/new">Submit an experience</Link>
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <CertificateDocument
            specimen
            seed={SPECIMEN_SEED}
            holder="qor1…specimen"
            issuer="qor1…specimen"
            title="Frontend Engineer"
            category="Work experience"
            dates="Jan 2025 – Oct 2026"
          />
          <ExampleChecks />
        </div>
      </section>

      <LiveStats />

      <Problem />

      <section
        id="why-post-quantum"
        aria-labelledby="pq-heading"
        className="scroll-mt-24 rounded-panel border border-line bg-surface p-6 sm:p-10"
      >
        <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex flex-col gap-3">
            <h2 id="pq-heading" className="text-2xl font-semibold sm:text-3xl">
              Why post-quantum
            </h2>
            <p className="text-lg text-ink-muted">
              A degree or a job reference needs to stay trustworthy for decades. Today's signatures could be forged once
              quantum computers mature — so a certificate signed now could be faked later. Credora certificates are
              signed with ML-DSA-87, a post-quantum standard (NIST FIPS 204), and QoreChain checks that signature
              itself.
            </p>
          </div>
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:items-stretch">
            {["ML-DSA-87 signature", "NIST FIPS 204", "Checked by QoreChain"].map((fact) => (
              <li
                key={fact}
                className="inline-flex items-center gap-2 rounded-control border border-line bg-surface-raised px-3 py-2 text-sm"
              >
                <CheckIcon size={14} className="shrink-0 text-seal-green" />
                {fact}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-24">
        <h2 id="how-heading" className="text-2xl font-semibold sm:text-3xl">
          How it works
        </h2>
        <ol className="mt-8 grid gap-4 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-4 rounded-panel border border-line bg-surface p-5 lg:flex-col lg:gap-3">
              <span
                aria-hidden="true"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-intaglio font-semibold text-intaglio"
              >
                {i + 1}
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="text-lg font-semibold">
                  <span className="sr-only">Step {i + 1}: </span>
                  {step.title}
                </h3>
                <p className="text-ink-muted">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Audiences />
      <UnderTheHood />
      <TryIt />
      <Proves />
      <Faq />
      <ClosingCta />
    </div>
  );
}
