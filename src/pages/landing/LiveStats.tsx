import { useEffect, useState } from "react";

import { Spinner } from "../../components/Spinner.js";
import { getStats, type Stats } from "../../lib/api.js";
import { latestBlockHeight } from "../../lib/lcd.js";

const BLOCK_REFRESH_MS = 6000;

function Stat({ label, value, live = false }: { label: string; value: ReactNodeLike; live?: boolean }): JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-panel border border-line bg-surface px-4 py-3">
      <dt className="flex items-center gap-2 text-sm text-ink-muted">
        {live && <span aria-hidden="true" className="size-2 rounded-full bg-seal-green" />}
        {label}
        {live && <span className="sr-only">(live)</span>}
      </dt>
      <dd className="text-xl font-semibold tabular-nums break-words sm:text-2xl">{value}</dd>
    </div>
  );
}

type ReactNodeLike = string | number | JSX.Element;

const format = (n: number): string => n.toLocaleString("en-GB");

/** "Live on QoreChain testnet": real counts from /api/stats and the real latest block. Nothing invented. */
export function LiveStats(): JSX.Element {
  const [stats, setStats] = useState<Stats | null | "error">(null);
  const [block, setBlock] = useState<number | null | "error">(null);

  useEffect(() => {
    let active = true;
    getStats()
      .then((s) => active && setStats(s))
      .catch(() => active && setStats("error"));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const read = async (): Promise<void> => {
      const height = await latestBlockHeight();
      if (active) setBlock((prev) => (height === null ? (prev === null ? "error" : prev) : height));
    };
    void read();
    const id = window.setInterval(() => void read(), BLOCK_REFRESH_MS);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  const loading = <Spinner size={18} label="Loading" />;
  const statValue = (pick: (s: Stats) => number): ReactNodeLike =>
    stats === null ? loading : stats === "error" ? "" : format(pick(stats));

  return (
    <section id="live" aria-labelledby="live-heading" className="scroll-mt-24">
      <h2 id="live-heading" className="text-lg font-semibold">
        Live on QoreChain testnet
      </h2>
      {stats === "error" && block === "error" ? (
        <p className="mt-3 text-ink-muted">The live numbers can't be loaded right now.</p>
      ) : (
        <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats !== "error" && (
            <>
              <Stat label="Certificates issued" value={statValue((s) => s.certificatesIssued)} />
              <Stat label="Claims submitted" value={statValue((s) => s.claimsSubmitted)} />
              <Stat label="Revoked" value={statValue((s) => s.certificatesRevoked)} />
            </>
          )}
          {block !== "error" && <Stat label="Latest block" value={block === null ? loading : format(block)} live />}
        </dl>
      )}
      <p className="mt-3 text-sm text-ink-muted">
        Every number here comes from Credora's records and QoreChain itself.
      </p>
    </section>
  );
}
