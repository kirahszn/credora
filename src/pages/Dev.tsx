import { App } from "../App.js";
import { HybridCheck } from "../HybridCheck.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";

/** /dev/hybrid: on-chain evidence tool from Stage 3. */
export function DevHybrid(): JSX.Element {
  useDocumentTitle("Dev: hybrid signing check");
  return <HybridCheck />;
}

/** /dev/network: the original create-qorechain-dapp starter. */
export function DevNetwork(): JSX.Element {
  useDocumentTitle("Dev: network starter");
  return <App />;
}
