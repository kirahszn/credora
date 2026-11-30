import { useId, useState, type ChangeEvent } from "react";
import { useNavigate } from "react-router";

import { AlertIcon } from "../components/Icons.js";
import { CONTROL_CLASSES } from "../components/Field.js";
import { parseCertificateFile, type CertificateRecord } from "../lib/verify.js";

export type VerifyLocationState = { fileRecord?: CertificateRecord; fileName?: string };

const MAX_FILE_BYTES = 256 * 1024;

/** Upload a Credora certificate file; it's checked against QoreChain instead of Credora's copy. */
export function CheckFileForm(): JSX.Element {
  const navigate = useNavigate();
  const inputId = useId();
  const [error, setError] = useState<string | null>(null);

  async function onChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError("This file is too large to be a Credora certificate file.");
      return;
    }
    const parsed = parseCertificateFile(await file.text());
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    const state: VerifyLocationState = { fileRecord: parsed.record, fileName: file.name };
    navigate(`/verify/${encodeURIComponent(parsed.record.certId || "file")}`, { state });
  }

  return (
    <div className="flex w-full max-w-xl flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-medium">
        Check a certificate file
      </label>
      <input
        id={inputId}
        type="file"
        accept="application/json,.json"
        onChange={(e) => void onChange(e)}
        className={`${CONTROL_CLASSES} file:mr-3 file:rounded-control file:border file:border-intaglio file:bg-surface file:px-3 file:py-1 file:text-intaglio`}
        aria-describedby={`${inputId}-hint${error ? ` ${inputId}-error` : ""}`}
      />
      <p id={`${inputId}-hint`} className="text-sm text-ink-muted">
        The file a holder downloaded from their certificate page. It's checked against QoreChain, not against
        Credora's copy.
      </p>
      {error && (
        <p id={`${inputId}-error`} className="flex items-center gap-1.5 text-sm text-seal-red">
          <AlertIcon />
          {error}
        </p>
      )}
    </div>
  );
}
