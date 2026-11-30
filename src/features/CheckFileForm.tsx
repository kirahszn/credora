import { useId, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useNavigate } from "react-router";

import { Button } from "../components/Button.js";
import { AlertIcon } from "../components/Icons.js";
import { parseCertificateFile, type CertificateRecord } from "../lib/verify.js";

export type VerifyLocationState = { fileRecord?: CertificateRecord; fileName?: string };

const MAX_FILE_BYTES = 256 * 1024;

function FileIcon(): JSX.Element {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" strokeLinejoin="round" />
      <path d="M14 3v5h5M12 17v-6M9.5 13.5 12 11l2.5 2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Drop (or choose) a Credora certificate file; it's checked against QoreChain instead of
 * Credora's copy. Same parsing and navigation as before: only the presentation changed.
 */
export function CheckFileForm(): JSX.Element {
  const navigate = useNavigate();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function handle(file: File | undefined): Promise<void> {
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

  function onChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    event.target.value = "";
    void handle(file);
  }

  function onDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setDragging(false);
    void handle(event.dataTransfer.files?.[0]);
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex flex-col items-center gap-3 rounded-panel border-2 border-dashed px-5 py-8 text-center transition-colors ${
          dragging ? "border-violet bg-violet-tint" : "border-field-border bg-surface hover:border-field-border-hover"
        }`}
      >
        <span className={dragging ? "text-violet" : "text-secondary"}>
          <FileIcon />
        </span>
        <p className="font-medium">Drop a Credora certificate file</p>
        <Button variant="secondary" onClick={() => input.current?.click()} aria-describedby={`${inputId}-hint`}>
          or choose a file
        </Button>
        <input
          ref={input}
          id={inputId}
          type="file"
          accept="application/json,.json"
          onChange={onChange}
          className="sr-only"
          tabIndex={-1}
          aria-label="Choose a Credora certificate file"
        />
      </div>
      <p id={`${inputId}-hint`} className="text-sm text-secondary">
        The .json file a holder downloads from their certificate page. It's checked against QoreChain, not Credora's
        copy.
      </p>
      {error && (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-revoked">
          <AlertIcon />
          {error}
        </p>
      )}
    </div>
  );
}
