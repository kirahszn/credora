import { Link, Outlet, ScrollRestoration, useLocation } from "react-router";

import { ButtonLink } from "../components/Button.js";
import { useWallet } from "../state/wallet.js";
import { Brand, SkipLink } from "./Brand.js";
import { Footer } from "./Footer.js";
import { WalletMenu } from "./WalletControls.js";
import { WalletNotice } from "./WalletNotice.js";

const NAV_LINK_BASE =
  "min-h-11 items-center whitespace-nowrap rounded-control px-2 text-sm font-medium text-secondary no-underline hover:bg-subtle hover:text-ink sm:px-3";
const NAV_LINK = `inline-flex ${NAV_LINK_BASE}`;

function PublicTopBar(): JSX.Element {
  const { address } = useWallet();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-6 sm:px-6">
        <Brand />
        <nav aria-label="Main" className="flex items-center gap-1">
          <Link to="/verify" className={NAV_LINK}>
            Verify
          </Link>
          <Link to="/#how-it-works" className={`hidden sm:inline-flex ${NAV_LINK_BASE}`}>
            How it works
          </Link>
        </nav>
        <div className="ml-auto">
          {address ? (
            <WalletMenu />
          ) : (
            <ButtonLink to="/credentials" variant="secondary" className="whitespace-nowrap px-3 sm:px-4">
              Open app
            </ButtonLink>
          )}
        </div>
      </div>
    </header>
  );
}

/** Layout for public pages: home, verification, certificates, 404. */
export function PublicLayout(): JSX.Element {
  // The homepage lays out its own full-width bands (the black hero); other pages get the column.
  const fullBleed = useLocation().pathname === "/";
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <SkipLink />
      <PublicTopBar />
      <WalletNotice />
      <main
        id="main"
        className={fullBleed ? "w-full flex-1" : "mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14"}
      >
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}
