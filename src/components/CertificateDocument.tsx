import { useRef, type ReactNode } from "react";

import { useElementSize } from "../hooks/useElementSize.js";
import { AddressChip } from "./AddressChip.js";
import { Guilloche } from "./Guilloche.js";
import { HashText } from "./HashText.js";
import { SealMark } from "./SealMark.js";

export type CertificateFields = {
  holder: string;
  issuer: string;
  title: string;
  category: string;
  /** Display string, for example "Jan 2025 – Oct 2026". */
  dates: string;
  /** Display string, for example "29 November 2026". */
  issuedAt?: string;
  certificateId?: string;
};

type CertificateDocumentProps = CertificateFields & {
  /** Seed for the engraving: the certificate hash or tx hash. */
  seed: string;
  /** Marks the document as a sample, not a real credential. */
  specimen?: boolean;
  /** When set, a "Revoked {date}" stamp is shown (date already formatted). */
  revokedOn?: string | null;
  revoked?: boolean;
  /** Text for fields that don't exist yet (default "Not issued"), e.g. "Assigned when issued". */
  pendingText?: string;
  /** A visible label for previews, e.g. "Preview, not issued yet". */
  previewLabel?: string;
  className?: string;
};

function Field({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-doc-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium">{children}</dd>
    </div>
  );
}

function Party({ label, address, specimen }: { label: string; address: string; specimen: boolean }): JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs text-doc-muted">{label}</dt>
      <dd className="min-w-0">
        {specimen ? <span className="font-mono text-sm">{address}</span> : <AddressChip address={address} />}
      </dd>
    </div>
  );
}

/**
 * The certificate itself: white paper, square corners, the one soft shadow, a violet guilloché
 * frame seeded with the certificate hash. Fraunces is used for the title only. Landscape
 * (~1.414:1) when there's room, portrait on narrow screens (container query).
 */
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
  revokedOn,
  revoked = false,
  pendingText,
  previewLabel,
  className = "",
}: CertificateDocumentProps): JSX.Element {
  const ref = useRef<HTMLElement>(null);
  const { width, height } = useElementSize(ref);
  const notIssued = pendingText ?? (specimen ? "Specimen, not issued" : "Not issued");

  return (
    <article
      ref={ref}
      aria-label={
        specimen
          ? "Specimen certificate, not a real credential"
          : previewLabel
            ? `${previewLabel}: ${title}`
            : `Certificate: ${title}${revoked ? " (revoked)" : ""}`
      }
      className={`paper @container relative overflow-hidden border border-line-strong bg-doc-paper text-doc-ink shadow-certificate ${className}`}
    >
      {/* Inner guilloché frame band. */}
      {width > 0 && height > 0 && (
        <Guilloche
          seed={seed}
          width={width}
          height={height}
          rosette={false}
          strokeClassName="stroke-doc-engrave"
          strokeOpacity={0.3}
          className="pointer-events-none absolute inset-0"
        />
      )}

      {/* Three groups: letterhead / title + parties / dates row with the seal. On wide documents the
          spare height of the 1.414:1 sheet sits around the middle group, never inside it. */}
      <div className="relative flex flex-col gap-6 px-7 py-8 @xl:aspect-[1.414/1] @xl:justify-between @xl:gap-8 @xl:px-[clamp(3rem,7cqw,4.5rem)] @xl:py-[clamp(2.5rem,6cqw,4rem)]">
        <div className="flex items-start justify-between gap-4">
          <span className="inline-flex items-center gap-2 text-sm font-semibold">
            <SealMark size={20} />
            Credora
          </span>
          <span className="flex flex-col items-end gap-1 text-right">
            {previewLabel && (
              <span className="rounded-full border border-pending/30 bg-pending-tint px-2.5 py-0.5 text-xs font-medium text-pending">
                {previewLabel}
              </span>
            )}
            <span className="text-sm text-doc-muted">{category}</span>
          </span>
        </div>

        <div className="flex flex-col gap-6 @xl:gap-7">
          <div className={`flex flex-col gap-1 ${revoked ? "pr-32 @xl:pr-52" : ""}`}>
            <p className="text-sm text-doc-muted">Certificate of</p>
            {/* Fraunces: certificate titles only. */}
            <h3 className="font-serif text-[1.75rem] leading-tight font-semibold break-words @xl:text-[clamp(2.5rem,6cqw,3.5rem)]">
              {title}
            </h3>
          </div>

          <dl className="grid gap-4 @lg:grid-cols-2">
            <Party label="Awarded to" address={holder} specimen={specimen} />
            <Party label="Issued by" address={issuer} specimen={specimen} />
          </dl>
        </div>

        <div className="flex flex-col gap-6 @xl:flex-row @xl:items-end @xl:justify-between @xl:border-t @xl:border-doc-muted/25 @xl:pt-6">
          <dl className="flex flex-wrap gap-x-8 gap-y-3">
            <Field label="Dates">{dates}</Field>
            <Field label="Issued on">{issuedAt ?? notIssued}</Field>
            <Field label="Certificate ID">
              {certificateId ? <HashText value={certificateId} bare className="text-sm" /> : notIssued}
            </Field>
          </dl>
          {/* Seal stays bottom-right at every size. */}
          <div className="flex items-center gap-3 self-end text-right @xl:flex-col @xl:items-end">
            <p className="max-w-[10rem] text-xs text-doc-muted @xl:order-2 @xl:max-w-[13rem]">
              Signed with ML-DSA-87 on QoreChain
            </p>
            <SealMark size={64} className="@xl:order-1" />
          </div>
        </div>
      </div>

      {revoked && (
        <div
          className="pointer-events-none absolute right-5 top-[4.75rem] max-w-[10.5rem] rotate-[-6deg] rounded-control border-2 border-revoked bg-doc-paper/90 px-3 py-1.5 text-center text-sm leading-tight font-semibold text-revoked @xl:right-10 @xl:top-[6.25rem] @xl:max-w-none @xl:text-base"
          role="img"
          aria-label={`Revoked${revokedOn ? ` ${revokedOn}` : ""}`}
        >
          Revoked{revokedOn ? ` ${revokedOn}` : ""}
        </div>
      )}

      {specimen && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          <span className="-rotate-[28deg] font-sans text-3xl font-semibold tracking-[0.2em] text-doc-red/20 @xl:text-[4.5rem]">
            SPECIMEN
          </span>
        </div>
      )}
    </article>
  );
}
