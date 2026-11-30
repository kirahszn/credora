import type { ReactNode } from "react";

type EmptyStateProps = {
  title: string;
  description: ReactNode;
  action?: ReactNode;
  /** Use 1 when the empty state is the main content of the page. */
  headingLevel?: 1 | 2;
};

export function EmptyState({ title, description, action, headingLevel = 2 }: EmptyStateProps): JSX.Element {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <div className="flex flex-col items-start gap-3 rounded-panel border border-dashed border-line-strong bg-surface px-6 py-10 sm:px-10">
      <Heading className="text-xl font-semibold">{title}</Heading>
      <p className="text-secondary">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
