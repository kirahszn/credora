import { Link } from "react-router";

import { SealMark } from "../components/SealMark.js";

/** Mark + "Credora" wordmark, linking home. */
export function Brand({ size = 26 }: { size?: number }): JSX.Element {
  return (
    <Link to="/" className="inline-flex min-h-11 items-center gap-2.5 text-lg font-semibold text-ink no-underline hover:text-ink">
      <SealMark size={size} />
      Credora
    </Link>
  );
}

export function SkipLink(): JSX.Element {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-control focus:bg-surface focus:px-3 focus:py-2 focus:shadow-popover"
    >
      Skip to content
    </a>
  );
}
