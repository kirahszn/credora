import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router";

import { AddressChip } from "../components/AddressChip.js";
import { Button } from "../components/Button.js";
import { CertificateDocument } from "../components/CertificateDocument.js";
import { CheckRow } from "../components/CheckRow.js";
import { HashText } from "../components/HashText.js";
import { AlertIcon, BanIcon, CheckIcon, CrossIcon } from "../components/Icons.js";
import { Spinner } from "../components/Spinner.js";
import type { VerifyLocationState } from "../features/CheckFileForm.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { getCertificate } from "../lib/api.js";
import { CATEGORY_LABELS } from "../lib/canonical.js";
import { dateOrNull, failedInPlainWords, recordFromApi } from "../lib/certificateView.js";
import { formatDate, formatDateRange } from "../lib/format.js";
import { lcdFetchJson } from "../lib/lcd.js";
import { last4 } from "../lib/qorexErrors.js";
import {
  isCertificatePayload,
  TITLES,
  verifyCertificate,
  type CertificateRecord,
  type CheckKey,
  type Evidence,
  type VerifyReport,
} from "../lib/verify.js";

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
  return api ? recordFromApi(api) : null;
}

/* ---------- Status band ---------- */

type Tone = "verified" | "revoked" | "unverifiable" | "neutral";

const TONE: Record<Tone, string> = {
  verified: "border-verified/40 bg-verified-tint",
  revoked: "border-revoked/40 bg-revoked-tint",
  unverifiable: "border-line-strong bg-unverifiable-tint",
  neutral: "border-line bg-surface",
};

const ICON_TONE: Record<Tone, string> = {
  verified: "text-verified",
  revoked: "text-revoked",
  unverifiable: "text-unverifiable",
  neutral: "text-secondary",
};

function StatusBand({
  tone,
  icon,
  title,
  sentence,
  action,
}: {
  tone: Tone;
  icon: ReactNode;
  title: string;
  sentence: ReactNode;
  action?: ReactNode;
}): JSX.Element {
  return (
    <div role="status" className={`flex flex-col gap-4 rounded-panel border px-5 py-5 sm:flex-row sm:items-start sm:px-6 ${TONE[tone]}`}>
      <span className={`mt-0.5 shrink-0 ${ICON_TONE[tone]}`}>{icon}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-secondary">{sentence}</p>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

function bandFor(report: VerifyReport, record: CertificateRecord, onRetry: () => void): JSX.Element {
  const payload = isCertificatePayload(record.payload) ? record.payload : null;
  const { outcome } = report;
  if (outcome.kind === "valid") {
    const issuer = payload ? last4(payload.issuer) : "the issuer";
    const issued = payload ? formatDate(payload.issued_at) : "it was issued";
    return (
      <StatusBand
        tone="verified"
        icon={<CheckIcon size={28} />}
        title="Valid credential"
        sentence={`Issued by ${issuer} and unchanged since ${issued}. It hasn't been revoked.`}
      />
    );
  }
  if (outcome.kind === "revoked") {
    const on = dateOrNull(outcome.revokedAt);
    return (
      <StatusBand
        tone="revoked"
        icon={<BanIcon size={28} />}
        title="Revoked credential"
        sentence={`The issuer revoked this credential${on ? ` on ${on}` : ""}. It was valid before then.`}
      />
    );
  }
  if (outcome.kind === "invalid") {
    return (
      <StatusBand
        tone="revoked"
        icon={<CrossIcon size={28} />}
        title="This credential doesn't check out"
        sentence={failedInPlainWords(report.checks)}
      />
    );
  }
  return (
    <StatusBand
      tone="unverifiable"
      icon={<AlertIcon size={28} />}
      title="We couldn't finish checking"
      sentence="This doesn't mean the credential is fake. Check your connection and try again."
      action={
        <Button variant="secondary" onClick={onRetry}>
          Check again
        </Button>
      }
    />
  );
}

/** "just now" for the first minute, then the time of the check. */
function useCheckedLabel(checkedAt: number | null): string {
  const [, tick] = useState(0);
  useEffect(() => {
    if (checkedAt === null) return;
    const id = window.setInterval(() => tick((n) => n + 1), 15_000);
    return () => window.clearInterval(id);
  }, [checkedAt]);
  if (checkedAt === null) return "";
  if (Date.now() - checkedAt < 60_000) return "just now";
  return `at ${new Date(checkedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

/* ---------- Checks with evidence ---------- */

function EvidenceList({ evidence }: { evidence: Evidence[] }): JSX.Element {
  return (
    <dl className="mt-2 flex flex-col gap-2 rounded-control border border-line bg-canvas p-3 text-sm">
      {evidence.map((e) => (
        <div key={`${e.label}-${e.value}`} className="flex min-w-0 flex-col gap-0.5">
          <dt className="text-xs text-secondary">{e.label}</dt>
          <dd className="min-w-0">
            {e.kind === "hash" ? (
              <HashText value={e.value} />
            ) : e.kind === "address" ? (
              <AddressChip address={e.value} />
            ) : (
              e.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Checks({ report, running }: { report: VerifyReport | undefined; running: boolean }): JSX.Element {
  return (
    <section aria-labelledby="checked-heading" className="flex flex-col gap-3">
      <h2 id="checked-heading" className="text-lg font-semibold">
        What we checked
      </h2>
      <ul className="min-w-0 divide-y divide-line rounded-panel border border-line bg-surface px-4 py-1 sm:px-5">
        {ORDER.map((key) => {
          const check = running ? undefined : report?.checks.find((c) => c.key === key);
          if (!check) return <CheckRow key={key} status="pending" label={TITLES[key]} explanation="Checking…" />;
          return (
            <CheckRow key={key} status={check.status} label={check.title} explanation={check.explanation}>
              {check.evidence.length > 0 && (
                <details className="group mt-1">
                  <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1 text-sm font-medium text-violet [&::-webkit-details-marker]:hidden">
                    <span className="group-open:hidden">Show evidence</span>
                    <span className="hidden group-open:inline">Hide evidence</span>
                  </summary>
                  <EvidenceList evidence={check.evidence} />
                </details>
              )}
            </CheckRow>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- Page ---------- */

/** /verify/:certId — independent verification. No wallet needed. */
export function VerifyResult(): JSX.Element {
  const { certId = "" } = useParams();
  const location = useLocation();
  const fileState = (location.state as VerifyLocationState | null) ?? null;
  const fileRecord = fileState?.fileRecord ?? null;
  useDocumentTitle("Credential check");

  const recordState = useAsync(() => loadRecord(certId, fileRecord), [certId, fileRecord]);
  const record = recordState.data;
  const reportState = useAsync(record ? () => verifyCertificate(record, { fetchJson: lcdFetchJson }) : null, [record]);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  useEffect(() => {
    if (reportState.data && !reportState.loading) setCheckedAt(Date.now());
  }, [reportState.data, reportState.loading]);
  const checkedLabel = useCheckedLabel(checkedAt);

  const shell = (children: ReactNode): JSX.Element => <div className="mx-auto flex max-w-6xl flex-col gap-8">{children}</div>;

  if (recordState.loading && record === undefined) {
    return shell(
      <StatusBand tone="neutral" icon={<Spinner size={24} />} title="Looking up the credential" sentence="One moment." />,
    );
  }
  if (recordState.error) {
    return shell(
      <StatusBand
        tone="unverifiable"
        icon={<AlertIcon size={28} />}
        title="We couldn't finish checking"
        sentence="This doesn't mean the credential is fake. Check your connection and try again."
        action={
          <Button variant="secondary" onClick={recordState.reload}>
            Check again
          </Button>
        }
      />,
    );
  }
  if (!record) {
    return shell(
      <StatusBand
        tone="unverifiable"
        icon={<AlertIcon size={28} />}
        title="No credential with this ID"
        sentence={
          <>
            Check that the link or ID was copied in full, or <Link to="/verify">check another credential</Link>.
          </>
        }
      />,
    );
  }

  const running = reportState.loading;
  const report = reportState.data ?? undefined;
  const payload = isCertificatePayload(record.payload) ? record.payload : null;
  const revoked = report?.outcome.kind === "revoked";
  const revokedOn = report?.outcome.kind === "revoked" ? dateOrNull(report.outcome.revokedAt) : null;
  const retry = (): void => reportState.reload();

  return shell(
    <>
      <div className="flex flex-col gap-2">
        {running || !report ? (
          <StatusBand
            tone="neutral"
            icon={<Spinner size={24} />}
            title="Checking on QoreChain"
            sentence="Each check runs in your browser, directly against QoreChain."
          />
        ) : (
          bandFor(report, record, retry)
        )}
        {reportState.error && (
          <StatusBand
            tone="unverifiable"
            icon={<AlertIcon size={28} />}
            title="We couldn't finish checking"
            sentence="This doesn't mean the credential is fake. Check your connection and try again."
            action={
              <Button variant="secondary" onClick={retry}>
                Check again
              </Button>
            }
          />
        )}
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-secondary">
          {checkedLabel && <span>Checked against QoreChain testnet {checkedLabel}</span>}
          <span>
            Source: {record.source === "file" ? `file ${fileState?.fileName ?? "you uploaded"}` : "Credora's record"}
          </span>
        </p>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {payload ? (
            <CertificateDocument
              seed={record.certId}
              holder={payload.holder}
              issuer={payload.issuer}
              title={payload.title}
              category={CATEGORY_LABELS[payload.category]}
              dates={formatDateRange(payload.start_date, payload.end_date)}
              issuedAt={formatDate(payload.issued_at)}
              certificateId={record.certId}
              revoked={revoked}
              revokedOn={revokedOn}
            />
          ) : (
            <p className="rounded-panel border border-line bg-surface p-6 text-secondary">
              This certificate's contents aren't in Credora's format, so they can't be shown.
            </p>
          )}
        </div>
        <Checks report={report} running={running} />
      </div>

      <section aria-labelledby="about-heading" className="flex flex-col gap-2 border-t border-line pt-6">
        <h2 id="about-heading" className="text-lg font-semibold">
          About this result
        </h2>
        <p className="text-secondary">
          Credora proves which QoreChain account issued this credential and that it hasn't been changed. It doesn't verify
          the issuer's real-world identity.
        </p>
        <p>
          <Link to={`/certificates/${record.certId}`}>View certificate page</Link>
        </p>
      </section>
    </>,
  );
}
