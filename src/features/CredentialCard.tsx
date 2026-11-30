import { useRef } from "react";
import { Link } from "react-router";

import { buttonClasses } from "../components/Button.js";
import { Guilloche } from "../components/Guilloche.js";
import { StatusPill } from "../components/StatusPill.js";
import { useElementSize } from "../hooks/useElementSize.js";
import { categoryLabel, parsePayload } from "../lib/certificateView.js";
import type { Certificate } from "../lib/claimRules.js";
import { formatDate } from "../lib/format.js";
import { last4 } from "../lib/qorexErrors.js";

/** A mini certificate: white paper, thin guilloché frame seeded by the cert hash, Fraunces title. */
export function CredentialCard({ certificate }: { certificate: Certificate }): JSX.Element {
  const ref = useRef<HTMLElement>(null);
  const { width, height } = useElementSize(ref);
  const payload = parsePayload(certificate);
  const title = payload?.title ?? "Certificate";

  return (
    <article
      ref={ref}
      aria-label={`${title}${certificate.revoked ? " (revoked)" : ""}`}
      className="paper relative flex flex-col overflow-hidden border border-line-strong bg-doc-paper"
    >
      {width > 0 && height > 0 && (
        <Guilloche
          seed={certificate.certHash}
          width={width}
          height={height}
          rosette={false}
          strokeClassName="stroke-doc-engrave"
          strokeOpacity={0.25}
          className="pointer-events-none absolute inset-0"
        />
      )}
      <div className="relative flex flex-1 flex-col gap-3 px-6 py-6">
        <div className="flex items-start justify-between gap-3">
          <span className="text-xs text-doc-muted">{payload ? categoryLabel(payload) : "Credential"}</span>
          <StatusPill status={certificate.revoked ? "revoked" : "approved"} />
        </div>
        <h3 className="font-serif text-xl leading-snug font-semibold break-words text-doc-ink">
          <Link to={`/certificates/${certificate.certHash}`} className="text-doc-ink no-underline hover:underline">
            {title}
          </Link>
        </h3>
        <p className="text-sm text-doc-muted">
          Issued by <span className="font-mono text-doc-ink">{last4(certificate.issuer)}</span>
          <br />
          {formatDate(certificate.issuedAt)}
        </p>
        <div className="mt-auto flex gap-2 pt-2">
          <Link
            to={`/certificates/${certificate.certHash}`}
            aria-label={`View ${title}`}
            className={buttonClasses("secondary", "min-h-9 flex-1 px-3")}
          >
            View
          </Link>
          <Link
            to={`/certificates/${certificate.certHash}#share`}
            aria-label={`Share ${title}`}
            className={buttonClasses("ghost", "min-h-9 flex-1 px-3")}
          >
            Share
          </Link>
        </div>
      </div>
    </article>
  );
}
