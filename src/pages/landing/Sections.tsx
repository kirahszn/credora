import { ButtonLink } from "../../components/Button.js";
import { HashText } from "../../components/HashText.js";
import { CheckIcon, CrossIcon } from "../../components/Icons.js";
import { DEMO_CERTIFICATES, EVIDENCE } from "../../content/evidence.js";
import { EXPLORER_URL } from "../../lib/qorechain.js";
import { TITLES, type CheckKey } from "../../lib/verify.js";
import { Section } from "./parts.js";

/* ---------- 3. The problem ---------- */

const PROBLEMS = [
  { title: "Self-reported", body: "CVs rely on what people say about themselves." },
  { title: "Slow to verify", body: "Recruiters email past employers and wait days." },
  { title: "Easy to forge", body: "PDFs and paper certificates can be edited." },
  { title: "Built to last", body: "Credentials must stay checkable for decades." },
];

export function Problem(): JSX.Element {
  return (
    <Section id="problem" label="The problem" title="Experience is easy to claim and hard to check.">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PROBLEMS.map((p) => (
          <li key={p.title} className="rounded-panel border border-line bg-surface p-5">
            <h3 className="font-semibold">{p.title}</h3>
            <p className="mt-1 text-ink-muted">{p.body}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ---------- 6. Built for three people ---------- */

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
    action: "Open issuer inbox",
    to: "/inbox",
  },
  {
    title: "Verifiers",
    body: "Check any certificate in seconds. No wallet, no account.",
    action: "Check a certificate",
    to: "/verify",
  },
];

export function Audiences(): JSX.Element {
  return (
    <Section id="who" title="Built for three people">
      <ul className="grid gap-4 md:grid-cols-3">
        {AUDIENCES.map((a) => (
          <li key={a.title} className="flex flex-col gap-4 rounded-panel border border-line bg-surface p-6">
            <div className="flex flex-1 flex-col gap-2">
              <h3 className="text-lg font-semibold">{a.title}</h3>
              <p className="text-ink-muted">{a.body}</p>
            </div>
            <ButtonLink to={a.to} variant="secondary" className="w-full sm:w-auto sm:self-start">
              {a.action}
            </ButtonLink>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ---------- 7. Under the hood ---------- */

const ACTIONS = [
  { action: "Submit claim", route: "Holder to issuer", memo: "credora:v1:claim:<claim fingerprint>" },
  { action: "Reject", route: "Issuer to holder", memo: "credora:v1:reject:<claim fingerprint>" },
  { action: "Issue", route: "Issuer to holder", memo: "credora:v1:issue:<certificate fingerprint>" },
  { action: "Revoke", route: "Issuer to holder", memo: "credora:v1:revoke:<certificate fingerprint>" },
];

/** Same wording as the pass results on the verification page (src/lib/verify.ts). */
const CHECKS: { key: CheckKey; body: string }[] = [
  { key: "found", body: "QoreChain has a successful transaction whose memo names exactly this certificate ID." },
  { key: "unchanged", body: "Re-hashing the certificate's details in your browser gives exactly its certificate ID." },
  {
    key: "pqc",
    body: "The transaction carries a 4627-byte ML-DSA-87 signature, and QoreChain recorded it as verified for the issuer.",
  },
  {
    key: "signer",
    body: "The issuer signed it from their own account, and their registered post-quantum key is the same one recorded at issue.",
  },
  { key: "revocation", body: "The issuer's transactions on QoreChain since the issue contain no revocation of this certificate." },
];

function ActionsTable(): JSX.Element {
  return (
    <>
      {/* Desktop/tablet: a table. */}
      <div className="hidden overflow-hidden rounded-panel border border-line md:block">
        <table className="w-full text-left">
          <caption className="sr-only">Credora actions and the transactions that record them</caption>
          <thead className="bg-surface-raised text-sm text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Action
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Sent
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Memo
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-surface">
            {ACTIONS.map((a) => (
              <tr key={a.action}>
                <th scope="row" className="px-4 py-3 font-semibold">
                  {a.action}
                </th>
                <td className="px-4 py-3 text-ink-muted">{a.route}</td>
                <td className="px-4 py-3">
                  <code className="font-mono text-sm break-words">{a.memo}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Phone: stacked cards with the same content. */}
      <ul className="flex flex-col gap-3 md:hidden">
        {ACTIONS.map((a) => (
          <li key={a.action} className="rounded-panel border border-line bg-surface p-4">
            <p className="font-semibold">{a.action}</p>
            <p className="text-sm text-ink-muted">{a.route}</p>
            <code className="mt-2 block font-mono text-sm break-words">{a.memo}</code>
          </li>
        ))}
      </ul>
    </>
  );
}

export function UnderTheHood(): JSX.Element {
  return (
    <Section
      id="under-the-hood"
      label="For technical readers"
      title="Under the hood"
      intro="What actually happens on QoreChain, and what a verifier's browser checks."
    >
      <div className="flex flex-col gap-14">
        <div className="flex flex-col gap-4">
          <h3 className="text-xl font-semibold">Every action is a signed transaction</h3>
          <ActionsTable />
          <p className="text-ink-muted">
            Each is signed with secp256k1 and ML-DSA-87. QoreChain verifies both before accepting it, and Credora's
            server re-checks the transaction before saving anything.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <h3 className="text-xl font-semibold">The five checks a verifier runs</h3>
          <ol className="flex flex-col gap-3">
            {CHECKS.map((c, i) => (
              <li key={c.key} className="flex gap-4 rounded-panel border border-line bg-surface p-4">
                <span
                  aria-hidden="true"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-intaglio text-sm font-semibold text-intaglio"
                >
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold">{TITLES[c.key]}</p>
                  <p className="text-ink-muted">{c.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex flex-col gap-4">
          <h3 className="text-xl font-semibold">Real evidence on testnet</h3>
          <ul className="flex flex-col gap-3">
            {EVIDENCE.map((e) => (
              <li key={e.txHash} className="flex flex-col gap-1 rounded-panel border border-line bg-surface p-4">
                <p className="font-semibold">{e.label}</p>
                <HashText value={e.txHash} className="text-sm" />
                <p className="text-sm text-ink-muted">
                  Search it on{" "}
                  <a href={EXPLORER_URL} target="_blank" rel="noreferrer">
                    explore.qore.network
                  </a>{" "}
                  (testnet).
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}

/* ---------- 8. Try it yourself ---------- */

export function TryIt(): JSX.Element {
  const { revoked, valid } = DEMO_CERTIFICATES;
  return (
    <Section
      id="try-it"
      title="Try it yourself"
      intro="Open a real certificate's verification page and watch each check run against QoreChain in your browser."
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        {valid && (
          <ButtonLink to={`/verify/${valid}`} className="w-full sm:w-auto">
            Check a valid certificate
          </ButtonLink>
        )}
        {revoked && (
          <ButtonLink to={`/verify/${revoked}`} variant={valid ? "secondary" : "primary"} className="w-full sm:w-auto">
            Check a revoked certificate
          </ButtonLink>
        )}
      </div>
    </Section>
  );
}

/* ---------- 10. FAQ ---------- */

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
      <div className="flex flex-col gap-3">
        {FAQ.map((item) => (
          <details key={item.q} className="group rounded-panel border border-line bg-surface">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-panel px-5 py-4 font-semibold [&::-webkit-details-marker]:hidden">
              {item.q}
              <span
                aria-hidden="true"
                className="inline-flex size-6 shrink-0 items-center justify-center text-xl leading-none text-intaglio transition-transform group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <p className="px-5 pb-5 text-ink-muted">{item.a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

/* ---------- 11. Closing call to action ---------- */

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
          Check a certificate
        </ButtonLink>
      </div>
    </section>
  );
}

/* ---------- 9. Proves / doesn't prove ---------- */

const PROVES = [
  "Which account issued the certificate",
  "That nothing has been changed since",
  "That the signature is post-quantum and checked by the chain",
  "Whether it has been revoked",
];

const DOES_NOT_PROVE = [
  "That the issuer is who they say they are — their address is always shown so you can judge",
];

export function Proves(): JSX.Element {
  return (
    <Section id="proves" title="What Credora proves, and what it doesn't">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-panel border border-line bg-surface p-6">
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
        <div className="rounded-panel border border-line bg-surface p-6">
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
    </Section>
  );
}
