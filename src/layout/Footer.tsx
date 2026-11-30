import { CHAIN_ID } from "../lib/qorechain.js";
import { Brand } from "./Brand.js";

const LINKS = [
  { href: "https://github.com/kirahszn/credora", label: "GitHub" },
  { href: "https://docs.qorechain.io", label: "QoreChain docs" },
  { href: "https://build.qorechain.io", label: "Build Before Q-Day" },
];

export function Footer(): JSX.Element {
  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-1">
          <Brand size={24} />
          <p className="text-sm text-secondary">Running on QoreChain testnet ({CHAIN_ID})</p>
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
