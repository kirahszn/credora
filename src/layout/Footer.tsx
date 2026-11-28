import { CHAIN_ID } from "../lib/qorechain.js";

export function Footer(): JSX.Element {
  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>Running on QoreChain testnet ({CHAIN_ID})</p>
        <a href="https://github.com/kirahszn/credora" target="_blank" rel="noreferrer">
          Source code on GitHub
        </a>
      </div>
    </footer>
  );
}
