import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";

import { CrossIcon, MenuIcon } from "../components/Icons.js";
import { SealMark } from "../components/SealMark.js";
import { useWallet } from "../state/wallet.js";
import { usePendingInboxCount } from "./usePendingInboxCount.js";
import { WalletMenu, WalletSheetControls } from "./WalletControls.js";

const NAV = [
  { to: "/verify", label: "Verify" },
  { to: "/credentials", label: "My credentials" },
  { to: "/inbox", label: "Issuer inbox", badge: true },
] as const;

function Badge({ count }: { count: number }): JSX.Element {
  return (
    <span className="ml-2 inline-flex min-w-5 items-center justify-center rounded-full bg-intaglio px-1.5 text-sm leading-5 font-semibold text-paper">
      {count}
      <span className="sr-only"> pending</span>
    </span>
  );
}

function NavLinks({ vertical, pending }: { vertical: boolean; pending: number | null }): JSX.Element {
  return (
    <ul className={vertical ? "flex flex-col" : "flex items-center gap-1"}>
      {NAV.map((item) => (
        <li key={item.to}>
          <NavLink
            to={item.to}
            className={({ isActive }) =>
              [
                "relative inline-flex min-h-11 items-center rounded-control px-3 no-underline",
                vertical ? "w-full text-lg" : "",
                isActive
                  ? "bg-surface-raised font-medium text-ink"
                  : "text-ink-muted hover:bg-surface hover:text-ink",
              ].join(" ")
            }
          >
            {({ isActive }) => (
              <>
                {/* Active marker: a bar under (desktop) or beside (sheet) the item, plus the raised fill. */}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className={
                      vertical
                        ? "absolute inset-y-2 left-0 w-0.5 rounded-full bg-intaglio"
                        : "absolute inset-x-3 -bottom-[10px] h-0.5 rounded-full bg-intaglio"
                    }
                  />
                )}
                {item.label}
                {"badge" in item && item.badge && pending !== null && pending > 0 && <Badge count={pending} />}
              </>
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

export function TopBar(): JSX.Element {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { address } = useWallet();
  const pending = usePendingInboxCount(address, pathname);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-xl font-semibold text-ink no-underline">
          <SealMark size={22} />
          Credora
        </Link>
        <nav aria-label="Main" className="hidden md:block">
          <NavLinks vertical={false} pending={pending} />
        </nav>
        <div className="ml-auto hidden items-center gap-4 md:flex">
          <Link
            to="/#how-it-works"
            className="hidden min-h-11 items-center text-sm text-ink-muted no-underline hover:text-ink lg:inline-flex"
          >
            How it works
          </Link>
          <WalletMenu />
        </div>
        <button
          type="button"
          className="ml-auto inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control border border-line-strong px-3 text-ink hover:border-line-strong-hover md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <CrossIcon /> : <MenuIcon />}
          Menu
          {!open && pending !== null && pending > 0 && <Badge count={pending} />}
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="absolute inset-x-0 top-full border-b border-line bg-paper px-4 pb-6 pt-3 md:hidden">
          <nav aria-label="Main">
            <NavLinks vertical pending={pending} />
          </nav>
          <div className="mt-4 border-t border-line pt-4">
            <WalletSheetControls />
          </div>
        </div>
      )}
    </header>
  );
}
