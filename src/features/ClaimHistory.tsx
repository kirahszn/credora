import type { ReactNode } from "react";

import { HashText } from "../components/HashText.js";
import type { Certificate, Claim } from "../lib/claimRules.js";
import { formatDate } from "../lib/format.js";
import { EXPLORER_URL } from "../lib/qorechain.js";

type Event = { key: string; title: string; when: string | null; tx: string | null; tone: "violet" | "verified" | "revoked" };

const DOT: Record<Event["tone"], string> = {
  violet: "border-violet bg-violet-tint",
  verified: "border-verified bg-verified-tint",
  revoked: "border-revoked bg-revoked-tint",
};

/** Submitted → decision (reject or issue) → revoked, each with its QoreChain transaction. Real data only. */
export function ClaimHistory({ claim, certificate }: { claim: Claim; certificate: Certificate | null }): JSX.Element {
  const events: Event[] = [{ key: "submitted", title: "Submitted", when: claim.createdAt, tx: claim.submitTx, tone: "violet" }];
  if (claim.decisionTx) {
    const issued = claim.status === "approved" || claim.status === "revoked" || claim.certHash !== null;
    events.push({
      key: "decision",
      title: issued ? "Approved and issued" : "Rejected",
      when: claim.decidedAt,
      tx: claim.decisionTx,
      tone: issued ? "verified" : "revoked",
    });
  }
  if (certificate?.revoked) {
    events.push({ key: "revoked", title: "Revoked", when: certificate.revokedAt, tx: certificate.revokeTx, tone: "revoked" });
  }

  return (
    <section aria-labelledby="history-heading" className="flex flex-col gap-4">
      <h2 id="history-heading" className="text-lg font-semibold">
        History
      </h2>
      <ol className="flex flex-col">
        {events.map((e, i) => (
          <li key={e.key} className="relative flex gap-4 pb-6 last:pb-0">
            {i < events.length - 1 && <span aria-hidden="true" className="absolute left-[9px] top-6 bottom-0 w-px bg-line-strong" />}
            <span aria-hidden="true" className={`relative mt-1 size-5 shrink-0 rounded-full border-2 ${DOT[e.tone]}`} />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-medium">
                {e.title}
                {e.when && <span className="font-normal text-secondary">, {formatDate(e.when)}</span>}
              </p>
              {e.tx && (
                <TxLine>
                  <HashText value={e.tx} className="text-sm" />
                </TxLine>
              )}
            </div>
          </li>
        ))}
      </ol>
      <p className="text-sm text-secondary">
        Search any transaction on{" "}
        <a href={EXPLORER_URL} target="_blank" rel="noreferrer">
          explore.qore.network
        </a>{" "}
        (testnet).
      </p>
    </section>
  );
}

function TxLine({ children }: { children: ReactNode }): JSX.Element {
  return <div className="flex flex-wrap items-center gap-x-2 text-sm text-secondary">Transaction {children}</div>;
}
