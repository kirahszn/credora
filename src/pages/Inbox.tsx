import { EmptyState } from "../components/EmptyState.js";
import { ClaimList } from "../features/ClaimList.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { listClaims } from "../lib/api.js";
import type { Claim } from "../lib/claimRules.js";
import { PageColumn } from "../layout/AppShell.js";
import { KeyNotice } from "../layout/KeyNotice.js";
import { RequireWallet } from "../layout/RequireWallet.js";
import { useWallet } from "../state/wallet.js";

/** Pending first; otherwise keep the API's newest-first order. */
function pendingFirst(claims: Claim[]): Claim[] {
  return [...claims].sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));
}

function IssuerClaims({ address }: { address: string }): JSX.Element {
  const { data, error, loading, reload } = useAsync(() => listClaims("issuer", address), [address]);

  if (loading && !data) return <Loading label="Loading claims addressed to you" />;
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data || data.length === 0) {
    return (
      <EmptyState
        title="No claims are waiting for you"
        description="When someone names your address as the issuer of an experience, it appears here for you to review."
      />
    );
  }
  const pending = data.filter((c) => c.status === "pending").length;
  return (
    <>
      <p className="text-ink-muted">
        {pending === 0 ? "Nothing is waiting for your review." : `${pending} waiting for your review.`}
      </p>
      <ClaimList claims={pendingFirst(data)} party="holder" hrefFor={(c) => `/inbox/${c.claimHash}`} />
    </>
  );
}

export function Inbox(): JSX.Element {
  useDocumentTitle("Issuer inbox");
  const { address } = useWallet();
  return (
    <PageColumn>
      <h1 className="text-3xl font-semibold">Issuer inbox</h1>
      <RequireWallet reason="Connect QoreX to see experiences that name your address as the issuer.">
        <KeyNotice />
        {address && <IssuerClaims address={address} />}
      </RequireWallet>
    </PageColumn>
  );
}
