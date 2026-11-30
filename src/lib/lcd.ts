/** Browser access to QoreChain REST through the /lcd proxy, for independent verification. */
import { REST_URL } from "./qorechain.js";
import type { FetchJson } from "./verify.js";

export const lcdFetchJson: FetchJson = async (path) => {
  const res = await fetch(`${REST_URL}${path}`, { headers: { accept: "application/json" } });
  const body: unknown = await res.json().catch(() => null);
  return { status: res.status, body };
};
