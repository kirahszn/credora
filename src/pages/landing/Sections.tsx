import { Link } from "react-router";

import { ButtonLink } from "../../components/Button.js";
import { HashText } from "../../components/HashText.js";
import { EditFileIcon, HourglassIcon, PersonIcon, ClockIcon } from "../../components/Icons.js";
import { DEMO_CERTIFICATES, EVIDENCE } from "../../content/evidence.js";
import { EXPLORER_URL } from "../../lib/qorechain.js";
import { Section } from "./parts.js";

/* ---------- 2. The problem ---------- */

const PROBLEMS = [
  { title: "Self-reported", body: "CVs rely on what people say about themselves.", Icon: PersonIcon },
  { title: "Slow to verify", body: "Recruiters email past employers and wait days.", Icon: ClockIcon },
  { title: "Easy to forge", body: "PDFs and paper certificates can be edited.", Icon: EditFileIcon },
  { title: "Built to last", body: "Credentials must stay checkable for decades.", Icon: HourglassIcon },
];

export function Problem(): JSX.Element {
  return (
    <Section id="problem" label="The problem" title="Experience is easy to claim and hard to check.">
      <ul className="grid gap-x-12 gap-y-8 sm:grid-cols-2">
        {PROBLEMS.map(({ title, body, Icon }) => (
          <li key={title} className="flex gap-4">
            <span
              aria-hidden="true"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-control bg-violet-tint text-violet"
            >
              <Icon size={20} />
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="font-semibold">{title}</h3>
              <p className="text-secondary">{body}</p>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ---------- 3. How it works ---------- */

const STEPS = [
  { title: "Submit", body: "You describe the experience and name who can confirm it." },
  { title: "Approve", body: "The issuer reviews it and approves from their QoreX wallet." },
  { title: "Record", body: "The approval is signed twice, classical and ML-DSA-87, and written to QoreChain." },
  { title: "Verify", body: "Anyone opens the link or scans the QR code and sees each check pass or fail." },
];

export function HowItWorks(): JSX.Element {
  return (
    <Section id="how-it-works" title="How it works">
      <ol className="grid gap-8 lg:grid-cols-4 lg:gap-10">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex gap-4 lg:flex-col lg:border-t lg:border-line-strong lg:pt-6">
            <span
              aria-hidden="true"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-violet font-semibold text-violet tabular-nums"
            >
              {i + 1}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="text-lg font-semibold">
                <span className="sr-only">Step {i + 1}: </span>
                {step.title}
              </h3>
              <p className="text-secondary">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/* ---------- 4. Built for three people ---------- */

const AUDIENCES = [
  {
    title: "Holders",
    body: "Collect proof of your work, studies and contributions, and share it with one link.",
    action: "Submit an experience",
    to: "/credentials/new",
  },
  {
    title: "Issuers",
    body: "Review requests addressed to you and sign the ones you can vouch for.",
    action: "Open the issuer inbox",
    to: "/inbox",
  },
  {
    title: "Verifiers",
    body: "Check any credential in seconds. No wallet, no account.",
    action: "Check a credential",
    to: "/verify",
  },
];

export function Audiences(): JSX.Element {
  return (
    <Section id="who" title="Built for three people">
      <ul className="grid gap-8 md:grid-cols-3 md:gap-10">
        {AUDIENCES.map((a) => (
          <li key={a.title} className="flex flex-col gap-2 border-t border-line-strong pt-6">
            <h3 className="text-lg font-semibold">{a.title}</h3>
            <p className="flex-1 text-secondary">{a.body}</p>
            <p className="mt-2">
              <Link to={a.to} className="inline-flex min-h-11 items-center font-medium">
                {a.action}
              </Link>
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ---------- 5. Why post-quantum + under the hood ---------- */

const ACTIONS = [
  { action: "Submit claim", memo: "credora:v1:claim:<claim fingerprint>" },
  { action: "Reject", memo: "credora:v1:reject:<claim fingerprint>" },
  { action: "Issue", memo: "credora:v1:issue:<certificate fingerprint>" },
  { action: "Revoke", memo: "credora:v1:revoke:<certificate fingerprint>" },
];

export function PostQuantum(): JSX.Element {
  return (
    <section id="why-post-quantum" aria-labelledby="pq-heading" className="scroll-mt-24">
      <div className="grid gap-14 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
        <div className="flex flex-col gap-4">
          <p className="text-sm font-medium text-violet">Why post-quantum</p>
          <h2 id="pq-heading" className="text-2xl font-semibold text-balance sm:text-3xl">
            Trust that has to last for decades
          </h2>
          <p className="max-w-[70ch] text-lg text-secondary">
            A degree or a job reference needs to stay trustworthy for decades. Today's signatures could be forged once
            quantum computers mature, so a certificate signed now could be faked later.
          </p>
          <p className="max-w-[70ch] text-lg text-secondary">
            Credora certificates are signed with ML-DSA-87, a post-quantum standard (NIST FIPS 204), alongside the usual
            classical signature. QoreChain verifies the post-quantum signature itself before it accepts the transaction.
          </p>
        </div>

        <div id="under-the-hood" className="flex min-w-0 scroll-mt-24 flex-col gap-10">
          <div className="flex flex-col gap-3">
            <h3 className="text-lg font-semibold">Every action is a signed transaction</h3>
            <div className="overflow-hidden rounded-panel border border-line bg-surface">
              <table className="w-full table-fixed text-left text-sm">
                <caption className="sr-only">Credora actions and the memos of the transactions that record them</caption>
                <thead className="bg-subtle text-secondary">
                  <tr>
                    <th scope="col" className="w-28 px-4 py-2.5 font-medium sm:w-32">
                      Action
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Memo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {ACTIONS.map((a) => (
                    <tr key={a.action}>
                      <th scope="row" className="px-4 py-2.5 align-top font-medium">
                        {a.action}
                      </th>
                      <td className="px-4 py-2.5">
                        <code className="font-mono text-[0.8125rem] [overflow-wrap:anywhere]">{a.memo}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-secondary">
              Each is signed with secp256k1 and ML-DSA-87. QoreChain verifies both, and Credora's server re-checks the
              transaction before saving anything.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="text-lg font-semibold">Real evidence on testnet</h3>
            <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
              {EVIDENCE.map((e) => (
                <li key={e.txHash} className="flex min-w-0 flex-col gap-1 px-4 py-3">
                  <p className="font-medium">{e.label}</p>
                  <HashText value={e.txHash} className="text-sm" />
                  <p className="text-sm text-secondary">
                    Search on{" "}
                    <a href={EXPLORER_URL} target="_blank" rel="noreferrer">
                      explore.qore.network
                    </a>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- 6. Try it yourself ---------- */

export function TryIt(): JSX.Element {
  const { revoked, valid } = DEMO_CERTIFICATES;
  return (
    <Section
      id="try-it"
      title="Try it yourself"
      intro="Open a real credential's verification page and watch each check run against QoreChain in your browser."
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        {valid && (
          <ButtonLink to={`/verify/${valid}`} className="w-full sm:w-auto">
            Check a valid credential
          </ButtonLink>
        )}
        {revoked && (
          <ButtonLink to={`/verify/${revoked}`} variant={valid ? "secondary" : "primary"} className="w-full sm:w-auto">
            Check a revoked credential
          </ButtonLink>
        )}
      </div>
      <p className="mt-4 text-secondary">
        Or drop a certificate file on the <Link to="/verify">verify page</Link>.
      </p>
    </Section>
  );
}

/* ---------- 7. FAQ and closing call to action ---------- */

const FAQ = [
  {
    q: "Do I need crypto or a wallet to check a certificate?",
    a: "No. Verifiers just open the link or scan the QR code.",
  },
  {
    q: "Who can issue a certificate?",
    a: "Any QoreChain account the holder names as issuer. Credora shows the issuer's address so you can judge who they are.",
  },
  {
    q: "What does it cost?",
    a: "Each action sends 1 uqor (one millionth of a test QOR) plus a small network fee, paid in test tokens on testnet.",
  },
  {
    q: "What happens if a certificate is revoked?",
    a: "It stays on record, and the verification page shows it as revoked with the date and transaction.",
  },
  {
    q: "Is my information public?",
    a: "Yes, in this version claims and certificates are public. Private credentials are planned.",
  },
  {
    q: "Why QoreChain?",
    a: "It verifies post-quantum signatures on every transaction at the chain level, not in an app.",
  },
];

/** Native <details>/<summary>: keyboard-operable (Enter/Space) and announced as expandable. */
export function Faq(): JSX.Element {
  return (
    <Section id="faq" title="Questions">
      <div className="divide-y divide-line border-y border-line">
        {FAQ.map((item) => (
          <details key={item.q} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold [&::-webkit-details-marker]:hidden">
              {item.q}
              <span
                aria-hidden="true"
                className="inline-flex size-6 shrink-0 items-center justify-center text-xl leading-none text-violet transition-transform group-open:rotate-45 motion-reduce:transition-none"
              >
                +
              </span>
            </summary>
            <p className="max-w-[70ch] pb-5 text-secondary">{item.a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

export function ClosingCta(): JSX.Element {
  return (
    <section aria-labelledby="start-heading" className="rounded-panel border border-line bg-surface p-6 sm:p-10">
      <h2 id="start-heading" className="text-2xl font-semibold sm:text-3xl">
        Start with one experience.
      </h2>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <ButtonLink to="/credentials/new" className="w-full sm:w-auto">
          Submit an experience
        </ButtonLink>
        <ButtonLink to="/verify" variant="secondary" className="w-full sm:w-auto">
          Check a credential
        </ButtonLink>
      </div>
    </section>
  );
}
