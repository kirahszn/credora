import { Link } from "react-router";

import { AddressChip } from "../components/AddressChip.js";
import { buttonClasses } from "../components/Button.js";
import { StatusPill } from "../components/StatusPill.js";
import { categoryLabel, parsePayload } from "../lib/certificateView.js";
import type { Certificate } from "../lib/claimRules.js";
import { formatDate } from "../lib/format.js";

export function CertificateList({ certificates }: { certificates: Certificate[] }): JSX.Element {
  return (
    <ul className="flex flex-col gap-3">
      {certificates.map((certificate) => {
        const payload = parsePayload(certificate);
        const title = payload?.title ?? "Certificate";
        return (
          <li
            key={certificate.certHash}
            className="flex flex-col gap-4 rounded-panel border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
          >
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link
                  to={`/certificates/${certificate.certHash}`}
                  className="min-w-0 text-lg font-semibold text-ink break-words hover:text-intaglio"
                >
                  {title}
                </Link>
                <StatusPill status={certificate.revoked ? "revoked" : "approved"} />
              </div>
              <p className="text-sm text-ink-muted">
                {payload ? `${categoryLabel(payload)}, ` : ""}issued {formatDate(certificate.issuedAt)}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                <span>Issuer</span>
                <AddressChip address={certificate.issuer} />
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link
                to={`/certificates/${certificate.certHash}#share`}
                className={buttonClasses(certificate.revoked ? "secondary" : "primary", "w-full sm:w-auto")}
                aria-label={`Share ${title}`}
              >
                Share
              </Link>
              <Link
                to={`/certificates/${certificate.certHash}`}
                className={buttonClasses("secondary", "w-full sm:w-auto")}
                aria-label={`View ${title}`}
              >
                View
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
