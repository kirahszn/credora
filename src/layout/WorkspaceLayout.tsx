import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from "react-router";

import { CrossIcon, MenuIcon } from "../components/Icons.js";
import { useWallet } from "../state/wallet.js";
import { Brand, SkipLink } from "./Brand.js";
import { usePendingInboxCount } from "./usePendingInboxCount.js";
import { WalletPanel } from "./WalletControls.js";
import { WalletNotice } from "./WalletNotice.js";

type Item = { to: string; label: string; end?: boolean; badge?: boolean };

const GROUPS: { heading: string; items: Item[] }[] = [
  {
    heading: "Holder",
    items: [
      { to: "/credentials", label: "My credentials", end: true },
      { to: "/credentials/new", label: "New claim", end: true },
    ],
  },
  { heading: "Issuer", items: [{ to: "/inbox", label: "Inbox", badge: true }] },
];

function Badge({ count }: { count: number }): JSX.Element {
  return (
    <span className="ml-auto inline-flex min-w-6 items-center justify-center rounded-full bg-violet-fill px-1.5 text-xs font-semibold text-on-violet">
      {count}
      <span className="sr-only"> pending</span>
    </span>
  );
}

/** Sidebar / sheet navigation groups. Active item: violet tint + violet text. */
function NavGroups({ pending, tall }: { pending: number | null; tall: boolean }): JSX.Element {
  return (
    <div className="flex flex-col gap-6">
      {GROUPS.map((group) => (
        <div key={group.heading} className="flex flex-col gap-1">
          <p className="px-3 text-xs font-medium text-secondary">{group.heading}</p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    [
                      "flex w-full items-center gap-2 rounded-control px-3 text-sm no-underline",
                      tall ? "min-h-11" : "min-h-10",
                      isActive
                        ? "bg-violet-tint font-medium text-violet hover:text-violet"
                        : "text-secondary hover:bg-subtle hover:text-ink",
                    ].join(" ")
                  }
                >
                  {item.label}
                  {item.badge && pending !== null && pending > 0 && <Badge count={pending} />}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function SidebarFooter(): JSX.Element {
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <WalletPanel />
      <div className="flex flex-col gap-1 px-3 text-xs text-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2 rounded-full bg-verified" />
          QoreChain testnet
        </span>
        <Link to="/dev/hybrid" className="inline-flex min-h-8 items-center text-xs text-secondary hover:text-ink">
          Developer tools
        </Link>
      </div>
    </div>
  );
}

/** Layout for the signed-in workspace: holder and issuer pages, and /dev tools. */
export function WorkspaceLayout(): JSX.Element {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { address } = useWallet();
  const pending = usePendingInboxCount(address, pathname);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="min-h-screen bg-canvas">
      <SkipLink />

      {/* Desktop (≥1024px): fixed 248px sidebar. */}
      <aside
        aria-label="Workspace"
        className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col gap-8 overflow-y-auto border-r border-line bg-surface px-3 py-4 lg:flex"
      >
        <div className="px-2">
          <Brand />
        </div>
        <nav aria-label="Workspace" className="flex-1">
          <NavGroups pending={pending} tall={false} />
        </nav>
        <SidebarFooter />
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-[248px]">
        {/* Below 1024px: top bar with a menu button opening a sheet. */}
        <header className="sticky top-0 z-40 border-b border-line bg-surface lg:hidden">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
            <Brand />
            <button
              type="button"
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:bg-subtle"
              aria-expanded={open}
              aria-controls="workspace-menu"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <CrossIcon /> : <MenuIcon />}
              Menu
              {!open && pending !== null && pending > 0 && (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-violet-fill px-1.5 text-xs font-semibold text-on-violet">
                  {pending}
                  <span className="sr-only"> pending</span>
                </span>
              )}
            </button>
          </div>
          {open && (
            <div
              id="workspace-menu"
              className="absolute inset-x-0 top-full flex max-h-[calc(100vh-4rem)] flex-col gap-6 overflow-y-auto border-b border-line bg-surface px-4 pb-6 pt-4 shadow-popover"
            >
              <nav aria-label="Workspace">
                <NavGroups pending={pending} tall />
              </nav>
              <SidebarFooter />
            </div>
          )}
        </header>

        <WalletNotice />
        <main id="main" className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-8 sm:px-8 sm:py-10">
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}
