/** Building blocks shared by the homepage sections. */
import type { ReactNode } from "react";

/** The page column used by every homepage band (the main element is full width on /). */
export function Container({ children, className = "" }: { children: ReactNode; className?: string }): JSX.Element {
  return <div className={`mx-auto w-full max-w-6xl px-4 sm:px-6 ${className}`}>{children}</div>;
}

/** One idea per section: heading, optional intro, content. Left-aligned, text capped at ~70ch. */
export function Section({
  id,
  title,
  intro,
  children,
  label,
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  children?: ReactNode;
  /** Small sentence-case label above the heading (never all caps). */
  label?: string;
}): JSX.Element {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24">
      {label && <p className="mb-2 text-sm font-medium text-violet">{label}</p>}
      <h2 id={`${id}-heading`} className="max-w-[30ch] text-2xl font-semibold text-balance sm:text-3xl">
        {title}
      </h2>
      {intro && <p className="mt-3 max-w-[70ch] text-lg text-secondary">{intro}</p>}
      {children && <div className="mt-10">{children}</div>}
    </section>
  );
}
