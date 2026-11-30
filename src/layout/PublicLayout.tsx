import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { Link, Outlet, ScrollRestoration, useLocation } from "react-router";

import { ButtonLink } from "../components/Button.js";
import { MenuIcon } from "../components/Icons.js";
import { useScrollSpy } from "../hooks/useScrollSpy.js";
import { useWallet } from "../state/wallet.js";
import { Brand, SkipLink } from "./Brand.js";
import { Footer } from "./Footer.js";
import { WalletMenu } from "./WalletControls.js";
import { WalletNotice } from "./WalletNotice.js";

/** The homepage sections the pill links to, in page order (ids live in src/pages/landing). */
const SECTIONS = [
  { id: "problem", label: "The problem" },
  { id: "how-it-works", label: "How it works" },
  { id: "who-its-for", label: "Who it's for" },
  { id: "under-the-hood", label: "Under the hood" },
  { id: "faq", label: "FAQ" },
] as const;
const SECTION_IDS = SECTIONS.map((s) => s.id);

/** The sticky bar takes 12px + 56px; a section counts as "in view" once it passes just below it. */
const BAR_OFFSET = 120;

// No display utility here: `hidden sm:inline-flex` would lose to a base `inline-flex`.
const LINK_SHAPE =
  "min-h-9 items-center whitespace-nowrap rounded-full px-3 text-sm font-medium no-underline transition-colors";
const LINK_BASE = `inline-flex ${LINK_SHAPE}`;
const LINK_IDLE = "text-secondary hover:bg-subtle hover:text-ink";
const LINK_ACTIVE = "bg-violet-tint text-ink hover:text-ink";

/** Smooth-scrolls to a homepage section (instantly with reduced motion) and keeps the hash in the URL. */
function scrollToSection(event: MouseEvent<HTMLAnchorElement>, id: string, after?: () => void): void {
  const el = document.getElementById(id);
  if (!el) return;
  event.preventDefault();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  window.history.replaceState(window.history.state, "", `#${id}`);
  after?.();
}

function SectionLink({
  id,
  label,
  active,
  onNavigate,
  block = false,
}: {
  id: string;
  label: string;
  active: boolean;
  onNavigate?: () => void;
  block?: boolean;
}): JSX.Element {
  return (
    <a
      href={`#${id}`}
      onClick={(e) => scrollToSection(e, id, onNavigate)}
      aria-current={active ? "location" : undefined}
      className={`${LINK_BASE} ${active ? LINK_ACTIVE : LINK_IDLE} ${block ? "min-h-11 w-full px-4" : ""}`}
    >
      {label}
    </a>
  );
}

/** Phone and tablet (< 1024px): the section links, plus Verify, in a sheet under the pill. */
function SectionMenu({ active }: { active: string | null }): JSX.Element {
  const [open, setOpen] = useState(false);
  const sheetId = useId();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: globalThis.MouseEvent): void => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={sheetId}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium text-ink hover:bg-subtle"
      >
        <MenuIcon size={18} />
        <span className="sr-only sm:not-sr-only">Menu</span>
      </button>
      {open && (
        <nav
          id={sheetId}
          aria-label="Sections"
          className="absolute inset-x-0 top-full mt-2 flex flex-col gap-1 rounded-panel border border-line bg-surface p-2 shadow-popover"
        >
          {SECTIONS.map((s) => (
            <SectionLink key={s.id} {...s} active={active === s.id} onNavigate={() => setOpen(false)} block />
          ))}
          <div className="my-1 border-t border-line" />
          <Link to="/verify" className={`${LINK_BASE} ${LINK_IDLE} min-h-11 w-full px-4`} onClick={() => setOpen(false)}>
            Verify
          </Link>
        </nav>
      )}
    </div>
  );
}

/** The floating pill: 12px from the top, centred, at most 1120px wide. */
function PillNav({ home }: { home: boolean }): JSX.Element {
  const { address } = useWallet();
  const active = useScrollSpy(SECTION_IDS, BAR_OFFSET, home);

  return (
    <header className="pointer-events-none sticky top-0 z-40 px-3 pt-3">
      <div className="pointer-events-auto relative mx-auto flex h-14 max-w-[1120px] items-center gap-2 rounded-full border border-line bg-surface/90 pr-2 pl-4 shadow-popover sm:pl-5">
        <Brand />

        {home ? (
          <nav aria-label="Sections" className="mx-auto hidden items-center gap-1 lg:flex">
            {SECTIONS.map((s) => (
              <SectionLink key={s.id} {...s} active={active === s.id} />
            ))}
          </nav>
        ) : (
          <nav aria-label="Main" className="ml-2 flex items-center gap-1 sm:ml-4">
            <Link to="/verify" className={`${LINK_BASE} ${LINK_IDLE}`}>
              Verify
            </Link>
            <Link to="/#how-it-works" className={`hidden sm:inline-flex ${LINK_SHAPE} ${LINK_IDLE}`}>
              How it works
            </Link>
          </nav>
        )}

        <div className={`ml-auto flex items-center gap-1 ${home ? "lg:ml-0" : ""}`}>
          {home && (
            // The wrapper carries `hidden`: the button's own base classes include `inline-flex`.
            <span className="hidden sm:inline-flex">
              <ButtonLink to="/verify" variant="ghost" className="min-h-10 rounded-full px-4">
                Verify
              </ButtonLink>
            </span>
          )}
          {address ? (
            <WalletMenu />
          ) : (
            <ButtonLink to="/credentials" className="min-h-10 rounded-full px-4 whitespace-nowrap">
              Open app
            </ButtonLink>
          )}
          {home && <SectionMenu active={active} />}
        </div>
      </div>
    </header>
  );
}

/** Layout for public pages: home, verification, certificates, 404. */
export function PublicLayout(): JSX.Element {
  // The homepage lays out its own full-width bands (the black hero); other pages get the column.
  const home = useLocation().pathname === "/";
  return (
    <div className="relative flex min-h-screen flex-col bg-canvas">
      {/* On the homepage the hero band starts behind the floating bar, so the top reads as one band. */}
      {home && <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[68px] bg-band" />}
      <SkipLink />
      <PillNav home={home} />
      <WalletNotice />
      <main
        id="main"
        className={home ? "w-full flex-1" : "mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14"}
      >
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}
