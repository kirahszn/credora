import { useEffect, useMemo, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router";

import { AddressChip } from "../components/AddressChip.js";
import { ButtonLink } from "../components/Button.js";
import { CertificateDocument } from "../components/CertificateDocument.js";
import { EmptyState } from "../components/EmptyState.js";
import { HashText } from "../components/HashText.js";
import { AlertIcon, BanIcon, CheckIcon, CrossIcon } from "../components/Icons.js";
import { Panel } from "../components/Panel.js";
import { Spinner } from "../components/Spinner.js";
import { StatusPill } from "../components/StatusPill.js";
import { DownloadCertificateFileButton, ManageCard } from "../features/CertificateActions.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { SharePanel } from "../features/SharePanel.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { getCertificate } from "../lib/api.js";
import { categoryLabel, dateOrNull, parsePayload, recordFromApi } from "../lib/certificateView.js";
import { formatDate, formatDateRange } from "../lib/format.js";
import { EXPLORER_URL } from "../lib/qorechain.js";
import { last4 } from "../lib/qorexErrors.js";
import { verifyCertificate, type VerifyReport } from "../lib/verify.js";
import { lcdFetchJson } from "../lib/lcd.js";
import { PageColumn } from "../layout/AppShell.js";
import { useWallet } from "../state/wallet.js";

/** "2026-11-29T12:00:00Z" -> "29 November 2026, 12:00:00 UTC" */
function formatTimestamp(iso: string): string {
  return `${formatDate(iso)}, ${iso.slice(11, 19)} UTC`;
}

function NotFound({ certHash }: { certHash: string }): JSX.Element {
  return (
    <PageColumn>
      <EmptyState
        headingLevel={1}
        title="No credential with this ID"
        description={
          <>
            No certificate with the ID <span className="break-all font-medium text-ink">“{certHash}”</span> was found.
          </>
        }
        action={
          <ButtonLink to="/verify" variant="secondary">
            Check another credential
          </ButtonLink>
        }
      />
    </PageColumn>
  );
}

function EvidenceRow({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[13rem_1fr] sm:gap-4">
      <dt className="text-sm text-secondary">{label}</dt>
      <dd className="min-w-0 text-sm">{children}</dd>
    </div>
  );
}

/* ---------- Sidebar: verification ---------- */

function VerificationCard({
  certId,
  report,
  running,
  error,
}: {
  certId: string;
  report: VerifyReport | undefined;
  running: boolean;
  error: string | null;
}): JSX.Element {
  let icon: ReactNode = <Spinner size={20} />;
  let title = "Checking on QoreChain";
  let detail: ReactNode = "Running the same five checks as the verification report.";
  let tone = "text-secondary";

  if (!running && error) {
    icon = <AlertIcon size={20} />;
    title = "We couldn't finish checking";
    detail = "This doesn't mean the credential is fake. Open the report to try again.";
    tone = "text-unverifiable";
  } else if (!running && report) {
    const passed = report.checks.filter((c) => c.status === "pass").length;
    const failed = report.checks.filter((c) => c.status === "fail");
    const { outcome } = report;
    if (outcome.kind === "valid") {
      icon = <CheckIcon size={20} />;
      title = "Valid credential";
      detail = `${passed} of ${report.checks.length} checks passed.`;
      tone = "text-verified";
    } else if (outcome.kind === "revoked") {
      icon = <BanIcon size={20} />;
      title = "Revoked credential";
      detail = `${passed} of ${report.checks.length} checks passed. The issuer has revoked it.`;
      tone = "text-revoked";
    } else if (outcome.kind === "invalid") {
      icon = <CrossIcon size={20} />;
      title = "This credential doesn't check out";
      detail = `Failed: ${failed.map((c) => c.title).join(", ")}.`;
      tone = "text-revoked";
    } else {
      icon = <AlertIcon size={20} />;
      title = "We couldn't finish checking";
      detail = "This doesn't mean the credential is fake. Open the report to try again.";
      tone = "text-unverifiable";
    }
  }

  return (
    <Panel>
      <h2 className="text-base font-semibold">Verification</h2>
      <div role="status" className="mt-3 flex items-start gap-3">
        <span className={`mt-0.5 shrink-0 ${tone}`}>{icon}</span>
        <div className="min-w-0">
          <p className="font-semibold">{title}</p>
          <p className="text-sm text-secondary">{detail}</p>
        </div>
      </div>
      <ButtonLink to={`/verify/${certId}`} className="mt-4 w-full">
        Open verification report
      </ButtonLink>
    </Panel>
  );
}

/* ---------- Page ---------- */

/** /certificates/:certHash — the issued certificate, with its live verification in the sidebar. */
export function CertificatePage(): JSX.Element {
  const { certHash = "" } = useParams();
  const { hash } = useLocation();
  const { address } = useWallet();
  const { data, error, loading, reload, setData } = useAsync(() => getCertificate(certHash.toLowerCase()), [certHash]);
  const payload = data ? parsePayload(data.certificate) : null;
  useDocumentTitle(payload ? payload.title : "Certificate");

  // Read-only: the same verifier as /verify/:certId, run against QoreChain on page load.
  const record = useMemo(() => (data ? recordFromApi(data) : null), [data]);
  const reportState = useAsync(record ? () => verifyCertificate(record, { fetchJson: lcdFetchJson }) : null, [record]);

  useEffect(() => {
    if (hash === "#share" && data) document.getElementById("share")?.scrollIntoView({ block: "start" });
  }, [hash, data]);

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

  const report = reportState.data ?? undefined;
  const sigBytes = report?.checks.find((c) => c.key === "pqc")?.evidence.find((e) => e.label === "ML-DSA-87 signature")?.value;
  const revokedOn = dateOrNull(certificate.revokedAt);
  const back = address ? { to: "/credentials", label: "Back to My credentials" } : { to: "/verify", label: "Back to Verify" };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Link to={back.to} className="inline-flex min-h-11 w-fit items-center text-sm font-medium">
          {back.label}
        </Link>
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold break-words sm:text-3xl">{payload.title}</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <StatusPill status={certificate.revoked ? "revoked" : "approved"} />
            <span className="text-sm text-secondary">
              Issued {formatDate(certificate.issuedAt)} by <span className="font-mono">{last4(certificate.issuer)}</span>
              {certificate.revoked && revokedOn ? `, revoked ${revokedOn}` : ""}
            </span>
          </div>
        </div>
      </div>

      {/* Desktop: main 2/3 + sticky sidebar 1/3. Phone order: document, sidebar cards, details. */}
      {/* Rows: auto (document) then 1fr, so the tall sidebar's height goes to row 2, not row 1. */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-8">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <CertificateDocument
            seed={certificate.certHash}
            holder={certificate.holder}
            issuer={certificate.issuer}
            title={payload.title}
            category={categoryLabel(payload)}
            dates={formatDateRange(payload.start_date, payload.end_date)}
            issuedAt={formatDate(certificate.issuedAt)}
            certificateId={certificate.certHash}
            revoked={certificate.revoked}
            revokedOn={revokedOn}
          />
        </div>

        <aside aria-label="Certificate actions" className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-stretch">
          <div className="flex flex-col gap-4 lg:sticky lg:top-24">
            <VerificationCard
              certId={certificate.certHash}
              report={report}
              running={reportState.loading}
              error={reportState.error}
            />
            <Panel>
              <h2 className="text-base font-semibold">Issuer</h2>
              <div className="mt-3">
                <AddressChip address={certificate.issuer} />
              </div>
              <p className="mt-2 text-sm text-secondary">Issuer identity isn't verified in this version.</p>
            </Panel>
            <SharePanel
              compact
              certId={certificate.certHash}
              title={payload.title}
              extraActions={
                <DownloadCertificateFileButton certificate={certificate} payload={payload} description={description} />
              }
            />
            <ManageCard
              certificate={certificate}
              onRevoked={(revoked) => setData({ certificate: revoked, description })}
            />
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2">
          {description && (
            <Panel>
              <h2 className="text-base font-semibold">Description</h2>
              <p className="mt-2 whitespace-pre-wrap">{description}</p>
            </Panel>
          )}

          <details className="group rounded-panel border border-line bg-surface">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-panel px-5 py-4 font-semibold sm:px-6 [&::-webkit-details-marker]:hidden">
              Blockchain evidence
              <span className="text-sm font-medium text-violet">
                <span className="group-open:hidden">Show</span>
                <span className="hidden group-open:inline">Hide</span>
              </span>
            </summary>
            <dl className="divide-y divide-line border-t border-line px-5 sm:px-6">
              <EvidenceRow label="Issue transaction">
                <HashText value={certificate.issueTx} />
              </EvidenceRow>
              <EvidenceRow label="Block">
                {certificate.issueHeight ?? "Unknown"}
                {certificate.issueBlockTime ? `, ${formatTimestamp(certificate.issueBlockTime)}` : ""}
              </EvidenceRow>
              <EvidenceRow label="ML-DSA-87 signature">
                {sigBytes ?? (reportState.loading ? "Checking on QoreChain…" : "Not available")}
              </EvidenceRow>
              <EvidenceRow label="Issuer key fingerprint">
                {certificate.issuerPqcPubkeySha256 ? <HashText value={certificate.issuerPqcPubkeySha256} /> : "Not recorded"}
              </EvidenceRow>
              <EvidenceRow label="Certificate ID">
                <HashText value={certificate.certHash} />
              </EvidenceRow>
              {certificate.revoked && certificate.revokeTx && (
                <EvidenceRow label="Revoke transaction">
                  <HashText value={certificate.revokeTx} />
                </EvidenceRow>
              )}
            </dl>
            <p className="border-t border-line px-5 py-4 text-sm text-secondary sm:px-6">
              Search any of these on{" "}
              <a href={EXPLORER_URL} target="_blank" rel="noreferrer">
                explore.qore.network
              </a>{" "}
              (testnet).
            </p>
          </details>
        </div>
      </div>
    </div>
  );
}
