type SpinnerProps = {
  size?: number;
  /** When set, the spinner is announced to screen readers with this text. */
  label?: string;
  className?: string;
};

export function Spinner({ size = 16, label, className = "" }: SpinnerProps): JSX.Element {
  return (
    <span role={label ? "status" : undefined} className={`inline-flex items-center ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        className="animate-spin"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity={0.25} strokeWidth={2} />
        <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
