import { useId, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";

import { Button } from "../components/Button.js";
import { CONTROL_CLASSES } from "../components/Field.js";
import { AlertIcon } from "../components/Icons.js";

/** Accepts a full Credora link (…/verify/<id>) or a bare certificate ID. */
export function extractCertificateId(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  const match = text.match(/\/verify\/([^/?#\s]+)/);
  const raw = match?.[1] ?? text;
  try {
    return decodeURIComponent(raw).trim() || null;
  } catch {
    return raw;
  }
}

export function CheckCertificateForm({ defaultValue = "" }: { defaultValue?: string }): JSX.Element {
  const navigate = useNavigate();
  const inputId = useId();
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const id = extractCertificateId(value);
    if (!id) {
      setError("Paste a certificate link or ID first.");
      return;
    }
    setError(null);
    navigate(`/verify/${encodeURIComponent(id)}`);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full max-w-xl flex-col gap-2">
      <label htmlFor={inputId} className="sr-only">
        Certificate link or ID
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={inputId}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste a certificate link or ID"
          autoComplete="off"
          spellCheck={false}
          className={`${CONTROL_CLASSES} sm:flex-1`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
        />
        <Button type="submit" className="shrink-0">
          Check certificate
        </Button>
      </div>
      {error && (
        <p id={`${inputId}-error`} className="flex items-center gap-1.5 text-sm text-seal-red">
          <AlertIcon />
          {error}
        </p>
      )}
    </form>
  );
}
