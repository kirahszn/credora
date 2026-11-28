import type { ReactNode } from "react";
import { Outlet, ScrollRestoration } from "react-router";

import { Footer } from "./Footer.js";
import { TopBar } from "./TopBar.js";
import { WalletNotice } from "./WalletNotice.js";

export function AppShell(): JSX.Element {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-control focus:bg-surface focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <TopBar />
      <WalletNotice />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}

/** Narrow column used by most inner pages. */
export function PageColumn({ children }: { children: ReactNode }): JSX.Element {
  return <div className="mx-auto flex max-w-3xl flex-col gap-6">{children}</div>;
}
