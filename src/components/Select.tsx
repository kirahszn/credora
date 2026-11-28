import { useId, type SelectHTMLAttributes } from "react";

import { CONTROL_CLASSES, describedBy, FieldShell, type FieldMessages } from "./Field.js";

export type SelectOption = { value: string; label: string };

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> &
  FieldMessages & {
    label: string;
    options: SelectOption[];
    placeholder?: string;
    optional?: boolean;
  };

export function Select({
  label,
  hint,
  error,
  optional,
  options,
  placeholder,
  id,
  className = "",
  ...rest
}: SelectProps): JSX.Element {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <FieldShell id={fieldId} label={label} hint={hint} error={error} optional={optional}>
      <select
        id={fieldId}
        className={`${CONTROL_CLASSES} ${className}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, { hint, error })}
        required={!optional}
        {...rest}
      >
        {placeholder !== undefined && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}
