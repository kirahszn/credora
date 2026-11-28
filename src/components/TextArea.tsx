import { useId, type TextareaHTMLAttributes } from "react";

import { CONTROL_CLASSES, describedBy, FieldShell, type FieldMessages } from "./Field.js";

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> &
  FieldMessages & {
    label: string;
    optional?: boolean;
  };

export function TextArea({ label, hint, error, optional, id, className = "", rows = 5, ...rest }: TextAreaProps): JSX.Element {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error} optional={optional}>
      <textarea
        id={fieldId}
        rows={rows}
        className={`${CONTROL_CLASSES} ${className}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, { hint, error })}
        required={!optional}
        {...rest}
      />
    </FieldShell>
  );
}
