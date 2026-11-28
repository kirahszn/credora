import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";

import { CrossIcon, MenuIcon } from "../components/Icons.js";
import { WalletControls } from "./WalletControls.js";

const NAV = [
  { to: "/verify", label: "Verify" },
  { to: "/credentials", label: "My credentials" },
  { to: "/inbox", label: "Issuer inbox" },
];

function NavLinks({ vertical = false }: { vertical?: boolean }): JSX.Element {
  return (
    <ul className={vertical ? "flex flex-col gap-1" : "flex items-center gap-6"}>
      {NAV.map((item) => (
        <li key={item.to}>
          <NavLink
            to={item.to}
            className={({ isActive }) =>
              `inline-flex min-h-10 items-center no-underline ${vertical ? "w-full" : ""} ${
                isActive
                  ? "font-medium text-ink underline decoration-intaglio decoration-2 underline-offset-[10px]"
                  : "text-ink-muted hover:text-ink"
              }`
            }
          >
            {item.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

export function TopBar(): JSX.Element {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl items-center gap-8 px-4 py-3 sm:px-6">
        <Link to="/" className="text-xl font-semibold text-ink no-underline">
          Credora
        </Link>
        <nav aria-label="Main" className="hidden md:block">
          <NavLinks />
        </nav>
        <div className="ml-auto hidden md:block">
          <WalletControls />
        </div>
        <button
          type="button"
          className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-control border border-line px-3 text-ink md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <CrossIcon /> : <MenuIcon />}
          Menu
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-line px-4 pb-5 pt-3 md:hidden">
          <nav aria-label="Main">
            <NavLinks vertical />
          </nav>
          <div className="mt-4 border-t border-line pt-4">
            <WalletControls stacked />
          </div>
        </div>
      )}
    </header>
  );
}
