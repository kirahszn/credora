import { useEffect, useState } from "react";

import { listClaims } from "../lib/api.js";

/**
 * Real count of pending claims addressed to `issuer`, refreshed when `refreshKey` changes
 * (e.g. on navigation). null when not connected or the count couldn't be loaded.
 */
export function usePendingInboxCount(issuer: string | null, refreshKey: string): number | null {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!issuer) {
      setCount(null);
      return;
    }
    let active = true;
    listClaims("issuer", issuer)
      .then((claims) => {
        if (active) setCount(claims.filter((c) => c.status === "pending").length);
      })
      .catch(() => {
        if (active) setCount(null);
      });
    return () => {
      active = false;
    };
  }, [issuer, refreshKey]);

  return count;
}
