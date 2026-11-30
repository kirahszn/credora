import { Link } from "react-router";

import { SealMark } from "../components/SealMark.js";
import { CHAIN_ID } from "../lib/qorechain.js";

const LINKS = [
  { href: "https://github.com/kirahszn/credora", label: "GitHub repository" },
  { href: "https://docs.qorechain.io", label: "QoreChain docs" },
  { href: "https://build.qorechain.io", label: "Build Before Q-Day" },
];

export function Footer(): JSX.Element {
  return (
    <footer className="mt-auto border-t border-line bg-paper">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-2">
          <Link to="/" className="inline-flex items-center gap-2 text-lg font-semibold text-ink no-underline">
            <SealMark size={20} />
            Credora
          </Link>
          <p className="text-sm text-ink-muted">Running on QoreChain testnet ({CHAIN_ID})</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-x-6">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
