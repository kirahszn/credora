import type { ReactNode } from "react";
import { useLocation, useParams } from "react-router";

import { AddressChip } from "../components/AddressChip.js";
import { Button, ButtonLink } from "../components/Button.js";
import { CertificateDocument } from "../components/CertificateDocument.js";
import { CheckRow } from "../components/CheckRow.js";
import { EmptyState } from "../components/EmptyState.js";
import { HashText } from "../components/HashText.js";
import { AlertIcon, BanIcon, CheckIcon, CrossIcon } from "../components/Icons.js";
import { Panel } from "../components/Panel.js";
import { Spinner } from "../components/Spinner.js";
import type { VerifyLocationState } from "../features/CheckFileForm.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { getCertificate } from "../lib/api.js";
import { CATEGORY_LABELS, type CertificatePayload } from "../lib/canonical.js";
import { formatDate, formatDateRange } from "../lib/format.js";
import { lcdFetchJson } from "../lib/lcd.js";
import { EXPLORER_URL } from "../lib/qorechain.js";
import {
  isCertificatePayload,
  TITLES,
  verifyCertificate,
  type CertificateRecord,
  type CheckKey,
  type Evidence,
  type Outcome,
  type VerifyReport,
} from "../lib/verify.js";
import { PageColumn } from "../layout/AppShell.js";

const ORDER: CheckKey[] = ["found", "unchanged", "pqc", "signer", "revocation"];

/** Loads the record from an uploaded file (preferred) or from Credora's API. null = not found. */
async function loadRecord(certId: string, file: CertificateRecord | null): Promise<CertificateRecord | null> {
  if (file) {
    // Also read Credora's revoked flag for this ID, best effort; everything else comes from the file.
    let apiRevocation: CertificateRecord["apiRevocation"] = null;
    try {
      const api = await getCertificate(file.certId);
      if (api) {
        const c = api.certificate;
        apiRevocation = { revoked: c.revoked, revokeTx: c.revokeTx, revokedAt: c.revokedAt };
      }
    } catch {
      // The file is still checked against QoreChain.
    }
    return { ...file, apiRevocation };
  }
  const api = await getCertificate(certId.toLowerCase());
  if (!api) return null;
  const c = api.certificate;
  let payload: unknown = null;
  try {
    payload = JSON.parse(c.payload);
  } catch {
    // Check 2 reports an unreadable payload.
  }
  return {
    source: "api",
    certId: c.certHash,
    payload: payload as CertificatePayload,
    description: api.description,
    issueTx: c.issueTx,
    issuerPqcPubkeySha256: c.issuerPqcPubkeySha256,
    apiRevocation: { revoked: c.revoked, revokeTx: c.revokeTx, revokedAt: c.revokedAt },
  };
}

function Banner({ outcome, running }: { outcome: Outcome | null; running: boolean }): JSX.Element {
  if (running || !outcome) {
    return (
      <div role="status" className="flex items-center gap-3 rounded-panel border border-line bg-surface px-5 py-4">
        <Spinner />
        <p className="font-medium">Checking on QoreChain…</p>
      </div>
    );
  }
  const styles: Record<Outcome["kind"], { border: string; icon: ReactNode; title: string }> = {
    valid: { border: "border-seal-green", icon: <CheckIcon size={20} className="text-seal-green" />, title: "Valid certificate" },
    revoked: { border: "border-seal-red", icon: <BanIcon size={20} className="text-seal-red" />, title: "Revoked" },
    invalid: { border: "border-seal-red", icon: <CrossIcon size={20} className="text-seal-red" />, title: "Not valid" },
    unknown: { border: "border-ochre", icon: <AlertIcon size={20} className="text-ochre" />, title: "Couldn't finish checking" },
  };
  const s = styles[outcome.kind];
  const detail =
    outcome.kind === "valid"
      ? "All five checks passed against QoreChain."
      : outcome.kind === "revoked"
        ? `The issuer revoked this certificate${outcome.revokedAt ? ` on ${formatDate(outcome.revokedAt)}` : ""}. The original record stays on QoreChain, but it's no longer valid.`
        : outcome.kind === "invalid"
          ? `These checks failed: ${outcome.failed.join(", ")}.`
          : `These checks couldn't reach QoreChain: ${outcome.unchecked.join(", ")}. Nothing has failed so far, but the certificate isn't confirmed.`;
  return (
    <div role="status" className={`flex items-start gap-3 rounded-panel border-2 ${s.border} bg-surface px-4 py-4 sm:px-5`}>
      <span className="mt-1 shrink-0">{s.icon}</span>
      <div>
        <p className="text-xl font-semibold">{s.title}</p>
        <p className="text-ink-muted">{detail}</p>
      </div>
    </div>
  );
}

function EvidenceList({ evidence }: { evidence: Evidence[] }): JSX.Element | null {
  if (evidence.length === 0) return null;
  return (
    <dl className="mt-2 flex flex-col gap-1 text-sm">
      {evidence.map((e) => (
        <div key={`${e.label}-${e.value}`} className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <dt className="text-ink-muted">{e.label}:</dt>
          <dd className="min-w-0 max-w-full">
            {e.kind === "hash" ? <HashText value={e.value} /> : e.kind === "address" ? <AddressChip address={e.value} /> : e.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Checks({ report, running }: { report: VerifyReport | undefined; running: boolean }): JSX.Element {
  return (
    <ul className="min-w-0 divide-y divide-line rounded-panel border border-line bg-surface px-4 py-2 sm:px-5">
      {ORDER.map((key) => {
        const check = running ? undefined : report?.checks.find((c) => c.key === key);
        return check ? (
          <CheckRow key={key} status={check.status} label={check.title} explanation={check.explanation}>
            <EvidenceList evidence={check.evidence} />
          </CheckRow>
        ) : (
          <CheckRow key={key} status="pending" label={TITLES[key]} explanation="Checking…" />
        );
      })}
    </ul>
  );
}

function Details({ record }: { record: CertificateRecord }): JSX.Element {
  const payload = isCertificatePayload(record.payload) ? record.payload : null;
  return (
    <>
      {payload && (
        <CertificateDocument
          seed={record.certId}
          holder={payload.holder}
          issuer={payload.issuer}
          title={payload.title}
          category={CATEGORY_LABELS[payload.category]}
          dates={formatDateRange(payload.start_date, payload.end_date)}
          issuedAt={`${formatDate(payload.issued_at)}, ${payload.issued_at.slice(11, 19)} UTC`}
          certificateId={record.certId}
        />
      )}
      <Panel>
        <dl className="flex flex-col gap-3">
          {payload && (
            <>
              <Field label="Holder">
                <AddressChip address={payload.holder} />
              </Field>
              <Field label="Issuer">
                <AddressChip address={payload.issuer} />
              </Field>
              <Field label="Issued">{formatDate(payload.issued_at)}</Field>
            </>
          )}
          <Field label="Certificate ID">
            <HashText value={record.certId} className="text-sm" />
          </Field>
          <Field label="Issue transaction">
            <HashText value={record.issueTx} className="text-sm" />
            <p className="mt-1 text-sm text-ink-muted">
              Search it on{" "}
              <a href={EXPLORER_URL} target="_blank" rel="noreferrer">
                explore.qore.network
              </a>{" "}
              (testnet).
            </p>
          </Field>
        </dl>
      </Panel>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/** /verify/:certId — independent verification. No wallet needed. */
export function VerifyResult(): JSX.Element {
  const { certId = "" } = useParams();
  const location = useLocation();
  const fileState = (location.state as VerifyLocationState | null) ?? null;
  const fileRecord = fileState?.fileRecord ?? null;
  useDocumentTitle("Certificate check");

  const recordState = useAsync(() => loadRecord(certId, fileRecord), [certId, fileRecord]);
  const record = recordState.data;
  const reportState = useAsync(
    record ? () => verifyCertificate(record, { fetchJson: lcdFetchJson }) : null,
    [record],
  );

  if (recordState.loading && record === undefined) {
    return (
      <PageColumn>
        <Loading label="Looking up the certificate" />
      </PageColumn>
    );
  }
  if (recordState.error) {
    return (
      <PageColumn>
        <h1 className="text-2xl font-semibold sm:text-3xl">Certificate check</h1>
        <LoadError message={recordState.error} onRetry={recordState.reload} />
      </PageColumn>
    );
  }
  if (!record) {
    return (
      <PageColumn>
        <EmptyState
          headingLevel={1}
          title="Certificate not found"
          description={
            <>
              No certificate with the ID <span className="break-all font-medium text-ink">“{certId}”</span> was found.
              Check that the link or ID was copied in full, or check the certificate file instead.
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

  const running = reportState.loading;
  const report = reportState.data ?? undefined;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold sm:text-3xl">Certificate check</h1>
        <p className="text-ink-muted">
          {record.source === "file"
            ? `Checking the file “${fileState?.fileName ?? "certificate file"}”. Its contents are compared with what the issuer recorded on QoreChain; Credora's copy isn't used.`
            : "Each check below is done in your browser, directly against QoreChain."}
        </p>
      </div>

      <Banner outcome={report?.outcome ?? null} running={running} />
      {reportState.error && <LoadError message={reportState.error} onRetry={reportState.reload} />}
      <Checks report={report} running={running} />
      {!running && (
        <div>
          <Button variant="secondary" onClick={reportState.reload}>
            Check again
          </Button>
        </div>
      )}

      <Details record={record} />

      <p className="text-sm text-ink-muted">
        Credora proves which account issued this. It doesn't prove the issuer's real-world identity.
      </p>
    </div>
  );
}
