import { useId, type InputHTMLAttributes } from "react";

import { CONTROL_CLASSES, describedBy, FieldShell, type FieldMessages } from "./Field.js";

export type TextFieldProps = InputHTMLAttributes<HTMLInputElement> &
  FieldMessages & {
    label: string;
    optional?: boolean;
  };

export function TextField({ label, hint, error, optional, id, className = "", ...rest }: TextFieldProps): JSX.Element {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error} optional={optional}>
      <input
        id={fieldId}
        className={`${CONTROL_CLASSES} ${className}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, { hint, error })}
        required={!optional}
        {...rest}
      />
    </FieldShell>
  );
}
