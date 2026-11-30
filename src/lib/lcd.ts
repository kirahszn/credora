/** Browser access to QoreChain REST through the /lcd proxy, for independent verification. */
import { REST_URL } from "./qorechain.js";
import type { FetchJson } from "./verify.js";

export const lcdFetchJson: FetchJson = async (path) => {
  const res = await fetch(`${REST_URL}${path}`, { headers: { accept: "application/json" } });
  const body: unknown = await res.json().catch(() => null);
  return { status: res.status, body };
};

/** QoreChain's latest block height, or null if it can't be read (never a made-up value). */
export async function latestBlockHeight(): Promise<number | null> {
  try {
    const { status, body } = await lcdFetchJson("/cosmos/base/tendermint/v1beta1/blocks/latest");
    if (status !== 200) return null;
    const height = (body as { block?: { header?: { height?: string } } } | null)?.block?.header?.height;
    return height && /^\d+$/.test(height) ? Number(height) : null;
  } catch {
    return null;
  }
}
