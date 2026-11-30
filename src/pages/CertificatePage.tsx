import { useEffect, type ReactNode } from "react";
import { useLocation, useParams } from "react-router";

import { AddressChip } from "../components/AddressChip.js";
import { ButtonLink } from "../components/Button.js";
import { CertificateDocument } from "../components/CertificateDocument.js";
import { EmptyState } from "../components/EmptyState.js";
import { HashText } from "../components/HashText.js";
import { Panel } from "../components/Panel.js";
import { StatusPill } from "../components/StatusPill.js";
import { CertificateActions } from "../features/CertificateActions.js";
import { SharePanel } from "../features/SharePanel.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { getCertificate } from "../lib/api.js";
import { categoryLabel, parsePayload } from "../lib/certificateView.js";
import { formatDate, formatDateRange } from "../lib/format.js";
import { EXPLORER_URL } from "../lib/qorechain.js";
import { PageColumn } from "../layout/AppShell.js";

function Row({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[11rem_1fr] sm:gap-4">
      <dt className="text-sm text-secondary">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/** "2026-11-29T12:00:00Z" -> "29 November 2026, 12:00:00 UTC" */
function formatTimestamp(iso: string): string {
  return `${formatDate(iso)}, ${iso.slice(11, 19)} UTC`;
}

function NotFound({ certHash }: { certHash: string }): JSX.Element {
  return (
    <PageColumn>
      <EmptyState
        headingLevel={1}
        title="Certificate not found"
        description={
          <>
            No certificate with the ID <span className="break-all font-medium text-ink">“{certHash}”</span> was found.
          </>
        }
        action={
          <ButtonLink to="/verify" variant="secondary">
            Check another certificate
          </ButtonLink>
        }
      />
    </PageColumn>
  );
}

/** The share panel; scrolls into view when the page was opened at #share (e.g. from /credentials). */
function ShareSection({ certId, title }: { certId: string; title: string }): JSX.Element {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === "#share") document.getElementById("share")?.scrollIntoView({ block: "start" });
  }, [hash]);
  return <SharePanel certId={certId} title={title} />;
}

/** /certificates/:certHash — the issued certificate. Independent checks live on /verify/:certHash. */
export function CertificatePage(): JSX.Element {
  const { certHash = "" } = useParams();
  const { data, error, loading, reload, setData } = useAsync(() => getCertificate(certHash.toLowerCase()), [certHash]);
  const payload = data ? parsePayload(data.certificate) : null;
  useDocumentTitle(payload ? payload.title : "Certificate");

  if (loading && data === undefined) {
    return (
      <PageColumn>
        <Loading label="Loading the certificate" />
      </PageColumn>
    );
  }
  if (error) {
    return (
      <PageColumn>
        <h1 className="text-2xl font-semibold sm:text-3xl">Certificate</h1>
        <LoadError message={error} onRetry={reload} />
      </PageColumn>
    );
  }
  if (!data) return <NotFound certHash={certHash} />;

  const { certificate, description } = data;
  if (!payload) {
    return (
      <PageColumn>
        <h1 className="text-2xl font-semibold sm:text-3xl">Certificate</h1>
        <LoadError message="This certificate's stored contents couldn't be read." onRetry={reload} />
      </PageColumn>
    );
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <div className="flex flex-col gap-3">
        <div>
          <StatusPill status={certificate.revoked ? "revoked" : "approved"} />
        </div>
        <h1 className="text-2xl font-semibold sm:text-3xl">{payload.title}</h1>
        <p className="text-secondary">
          {categoryLabel(payload)}, {formatDateRange(payload.start_date, payload.end_date)}
        </p>
      </div>

      <CertificateActions
        certificate={certificate}
        payload={payload}
        description={description}
        onRevoked={(revoked) => setData({ certificate: revoked, description })}
      />

      <ShareSection certId={certificate.certHash} title={payload.title} />

      <CertificateDocument
        seed={certificate.certHash}
        holder={certificate.holder}
        issuer={certificate.issuer}
        title={payload.title}
        category={categoryLabel(payload)}
        dates={formatDateRange(payload.start_date, payload.end_date)}
        issuedAt={formatTimestamp(certificate.issuedAt)}
        certificateId={certificate.certHash}
      />

      <Panel>
        <dl className="divide-y divide-line">
          <Row label="Status">{certificate.revoked ? "Revoked by the issuer" : "Issued"}</Row>
          <Row label="Holder">
            <AddressChip address={certificate.holder} />
          </Row>
          <Row label="Issuer">
            <AddressChip address={certificate.issuer} />
          </Row>
          {description && (
            <Row label="Description">
              <p className="whitespace-pre-wrap">{description}</p>
            </Row>
          )}
          <Row label="Issued">{formatTimestamp(certificate.issuedAt)}</Row>
          <Row label="Certificate ID">
            <HashText value={certificate.certHash} className="text-sm" />
          </Row>
          <Row label="Issue transaction">
            <HashText value={certificate.issueTx} className="text-sm" />
            <p className="mt-1 text-sm text-secondary">
              Check it yourself: search it on{" "}
              <a href={EXPLORER_URL} target="_blank" rel="noreferrer">
                explore.qore.network
              </a>{" "}
              (testnet)
              {certificate.issueHeight ? `, block ${certificate.issueHeight}` : ""}.
            </p>
          </Row>
          {certificate.revoked && certificate.revokeTx && (
            <Row label="Revoke transaction">
              <HashText value={certificate.revokeTx} className="text-sm" />
            </Row>
          )}
        </dl>
      </Panel>

      <p className="text-sm text-secondary">
        Credora proves which account issued this. It doesn't prove the issuer's real-world identity.
      </p>
    </div>
  );
}
