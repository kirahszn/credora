import type { ReactNode } from "react";

/**
 * Page layouts live in PublicLayout.tsx and WorkspaceLayout.tsx. This file keeps the narrow
 * column wrapper that many pages share.
 */
export function PageColumn({ children }: { children: ReactNode }): JSX.Element {
  return <div className="mx-auto flex max-w-3xl flex-col gap-6">{children}</div>;
}
