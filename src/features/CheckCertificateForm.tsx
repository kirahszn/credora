import { useId, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";

import { Button } from "../components/Button.js";
import { CONTROL_CLASSES } from "../components/Field.js";
import { AlertIcon } from "../components/Icons.js";

/**
 * Accepts a full Credora link (…/verify/<id> or …/certificates/<id>) or a bare 64-hex certificate ID.
 * Returns the lowercase ID, or null if the input isn't one of those.
 */
export function extractCertificateId(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  const match = text.match(/\/(?:verify|certificates)\/([^/?#\s]+)/);
  let raw = match?.[1] ?? text;
  try {
    raw = decodeURIComponent(raw);
  } catch {
    // keep as typed
  }
  const id = raw.trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(id) ? id : null;
}

type CheckCertificateFormProps = {
  defaultValue?: string;
  buttonLabel?: string;
  /** Show the field's label visibly (otherwise it's for screen readers only). */
  label?: string;
  /** Stack the input and button (for narrow cards). */
  stacked?: boolean;
  /** On the black hero band: error text in a light red that stays readable there. */
  onDark?: boolean;
};

export function CheckCertificateForm({
  defaultValue = "",
  buttonLabel = "Check certificate",
  label,
  stacked = false,
  onDark = false,
}: CheckCertificateFormProps): JSX.Element {
  const navigate = useNavigate();
  const inputId = useId();
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!value.trim()) {
      setError("Paste a certificate link or ID first.");
      return;
    }
    const id = extractCertificateId(value);
    if (!id) {
      setError("That doesn't look like a certificate link or ID. An ID is 64 characters of 0–9 and a–f.");
      return;
    }
    setError(null);
    navigate(`/verify/${encodeURIComponent(id)}`);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex w-full max-w-xl flex-col gap-2">
      <label htmlFor={inputId} className={label ? "text-sm font-medium" : "sr-only"}>
        {label ?? "Certificate link or ID"}
      </label>
      <div className={stacked ? "flex flex-col gap-2" : "flex flex-col gap-2 sm:flex-row"}>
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
          {buttonLabel}
        </Button>
      </div>
      {error && (
        <p
          id={`${inputId}-error`}
          className={`flex items-center gap-1.5 text-sm ${onDark ? "text-[#FDA29B]" : "text-revoked"}`}
        >
          <AlertIcon />
          {error}
        </p>
      )}
    </form>
  );
}
