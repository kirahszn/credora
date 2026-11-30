import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router";

import { Spinner } from "./Spinner.js";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 text-sm font-medium no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-60";

/** One violet primary per view; secondary is transparent with a line-strong border; ghost is text only. */
const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-violet-fill text-on-violet hover:bg-violet-fill-hover hover:text-on-violet",
  secondary: "border border-line-strong bg-transparent text-ink hover:bg-subtle hover:text-ink",
  ghost: "text-violet hover:bg-subtle hover:text-violet-hover",
  /** Danger outline, for irreversible actions such as revoking. */
  danger: "border border-revoked/40 bg-transparent text-revoked hover:bg-revoked-tint hover:text-revoked",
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
