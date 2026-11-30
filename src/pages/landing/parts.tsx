/** Building blocks shared by the homepage sections. */
import type { ReactNode } from "react";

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
      {label && <p className="mb-2 text-sm font-medium text-intaglio">{label}</p>}
      <h2 id={`${id}-heading`} className="text-2xl font-semibold sm:text-3xl">
        {title}
      </h2>
      {intro && <p className="mt-3 text-lg text-ink-muted">{intro}</p>}
      {children && <div className="mt-8">{children}</div>}
    </section>
  );
}
