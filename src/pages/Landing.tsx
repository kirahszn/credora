import { useEffect, useState } from "react";
import { Link } from "react-router";

import { CertificateDocument } from "../components/CertificateDocument.js";
import { CheckRow } from "../components/CheckRow.js";
import { CheckIcon, CrossIcon } from "../components/Icons.js";
import { CheckCertificateForm } from "../features/CheckCertificateForm.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion.js";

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

const PROVES = [
  "Which account issued the certificate",
  "That nothing has been changed since",
  "That the signature is post-quantum and checked by the chain",
  "Whether it has been revoked",
];

const DOES_NOT_PROVE = [
  "That the issuer is who they say they are — their address is always shown so you can judge",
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

export function Landing(): JSX.Element {
  useDocumentTitle(null);

  return (
    <div className="flex flex-col gap-20 sm:gap-24">
      <section className="grid items-start gap-12 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col gap-6 lg:pt-10">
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

        <div className="flex flex-col gap-5">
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

      <section id="how-it-works" aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-2xl font-semibold">
          How it works
        </h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex flex-col gap-2 border-t border-line pt-4">
              <span className="text-sm font-medium text-intaglio">Step {i + 1}</span>
              <h3 className="text-lg font-semibold">{step.title}</h3>
              <p className="text-ink-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="proves-heading">
        <h2 id="proves-heading" className="text-2xl font-semibold">
          What Credora proves, and what it doesn't
        </h2>
        <div className="mt-8 grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="text-lg font-semibold">It proves</h3>
            <ul className="mt-3 flex flex-col gap-2">
              {PROVES.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckIcon className="mt-1 shrink-0 text-seal-green" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-lg font-semibold">It doesn't prove</h3>
            <ul className="mt-3 flex flex-col gap-2">
              {DOES_NOT_PROVE.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CrossIcon className="mt-1 shrink-0 text-ink-muted" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
