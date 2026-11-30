import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router";

import { Spinner } from "./Spinner.js";

export type ButtonVariant = "primary" | "secondary" | "ghost";

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 text-base font-medium no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-intaglio text-paper hover:bg-intaglio-hover",
  secondary:
    "border border-line-strong bg-transparent text-ink hover:border-line-strong-hover hover:bg-surface-raised",
  ghost: "text-intaglio hover:bg-surface-raised",
};

export function buttonClasses(variant: ButtonVariant = "primary", extra = ""): string {
  return `${BASE} ${VARIANTS[variant]} ${extra}`.trim();
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  loading?: boolean;
};

export function Button({
  variant = "primary",
  loading = false,
  disabled,
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps): JSX.Element {
  return (
    <button
      type={type}
      className={buttonClasses(variant, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

type ButtonLinkProps = LinkProps & { variant?: ButtonVariant };

/** A navigation link styled as a button. */
export function ButtonLink({ variant = "primary", className = "", ...rest }: ButtonLinkProps): JSX.Element {
  return <Link className={buttonClasses(variant, typeof className === "string" ? className : "")} {...rest} />;
}
