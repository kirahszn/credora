import { useRef, type ReactNode } from "react";

import { useElementSize } from "../hooks/useElementSize.js";
import { Guilloche } from "./Guilloche.js";

export type CertificateFields = {
  holder: string;
  issuer: string;
  title: string;
  category: string;
  /** Display string, for example "Jan 2025 – Oct 2026". */
  dates: string;
  issuedAt?: string;
  certificateId?: string;
};

type CertificateDocumentProps = CertificateFields & {
  /** Seed for the engraving: the certificate hash or tx hash. */
  seed: string;
  /** Marks the document as a sample, not a real credential. */
  specimen?: boolean;
  className?: string;
};

function Row({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-doc-muted">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

/** The certificate itself. Plex Serif lives only here. Square corners. */
export function CertificateDocument({
  holder,
  issuer,
  title,
  category,
  dates,
  issuedAt,
  certificateId,
  seed,
  specimen = false,
  className = "",
}: CertificateDocumentProps): JSX.Element {
  const ref = useRef<HTMLElement>(null);
  const { width, height } = useElementSize(ref);
  const notIssued = specimen ? "Specimen, not issued" : "Not issued";

  return (
    <article
      ref={ref}
      aria-label={specimen ? "Specimen certificate, not a real credential" : `Certificate: ${title}`}
      className={`relative overflow-hidden border border-doc-line bg-doc-paper text-doc-ink shadow-certificate ${className}`}
    >
      {width > 0 && height > 0 && (
        <Guilloche
          seed={seed}
          width={width}
          height={height}
          rosette={false}
          strokeClassName="stroke-doc-engrave"
          className="pointer-events-none absolute inset-0"
        />
      )}

      <div className="relative px-6 py-8 sm:px-10 sm:py-11">
        <Guilloche
          seed={seed}
          width={104}
          height={104}
          border={false}
          strokeClassName="stroke-doc-engrave"
          className="pointer-events-none absolute right-5 top-5 size-16 sm:right-9 sm:top-9 sm:size-26"
        />

        <p className="pr-16 text-sm text-doc-muted sm:pr-28">Credora certificate</p>
        {/* Fraunces is used for certificate titles only. */}
        <h3 className="mt-2 pr-16 font-serif text-2xl font-semibold break-words sm:pr-28 sm:text-3xl">{title}</h3>
        <p className="mt-1 text-doc-muted">{category}</p>

        <dl className="mt-7 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          <Row label="Holder">
            <span className="font-mono text-sm break-all">{holder}</span>
          </Row>
          <Row label="Issuer">
            <span className="font-mono text-sm break-all">{issuer}</span>
          </Row>
          <Row label="Dates">{dates}</Row>
          <Row label="Issued at">{issuedAt ?? notIssued}</Row>
          <div className="sm:col-span-2">
            <Row label="Certificate ID">
              {certificateId ? <span className="font-mono text-sm break-all">{certificateId}</span> : notIssued}
            </Row>
          </div>
        </dl>
      </div>

      {specimen && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <span className="-rotate-[28deg] font-sans text-3xl font-semibold tracking-[0.2em] text-doc-red/20 sm:text-[4.5rem]">
            SPECIMEN
          </span>
        </div>
      )}
    </article>
  );
}
