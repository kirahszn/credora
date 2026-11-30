import { Link } from "react-router";

import { AddressChip } from "../components/AddressChip.js";
import { StatusPill } from "../components/StatusPill.js";
import { parsePayload } from "../lib/certificateView.js";
import type { Certificate } from "../lib/claimRules.js";
import { formatDate } from "../lib/format.js";

export function CertificateList({ certificates }: { certificates: Certificate[] }): JSX.Element {
  return (
    <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
      {certificates.map((certificate) => {
        const payload = parsePayload(certificate);
        return (
          <li
            key={certificate.certHash}
            className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex min-w-0 flex-col gap-1">
              <Link to={`/certificates/${certificate.certHash}`} className="text-lg font-semibold">
                {payload?.title ?? "Certificate"}
              </Link>
              <p className="text-sm text-ink-muted">Issued {formatDate(certificate.issuedAt)}</p>
              <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                <span>Issuer</span>
                <AddressChip address={certificate.issuer} />
              </div>
            </div>
            <div className="flex shrink-0 flex-row items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
              <StatusPill status={certificate.revoked ? "revoked" : "approved"} />
              <Link
                to={`/certificates/${certificate.certHash}#share`}
                className="text-sm"
                aria-label={`Share ${payload?.title ?? "certificate"}`}
              >
                Share
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
