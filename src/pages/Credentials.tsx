import { ButtonLink } from "../components/Button.js";
import { EmptyState } from "../components/EmptyState.js";
import { ClaimList } from "../features/ClaimList.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { CertificateList } from "../features/CertificateList.js";
import { listCertificates, listClaims } from "../lib/api.js";
import { PageColumn } from "../layout/AppShell.js";
import { KeyNotice } from "../layout/KeyNotice.js";
import { RequireWallet } from "../layout/RequireWallet.js";
import { useWallet } from "../state/wallet.js";

/** Certificates held by this address; shown only when there is at least one. */
function HolderCertificates({ address }: { address: string }): JSX.Element | null {
  const { data, error, loading, reload } = useAsync(() => listCertificates("holder", address), [address]);

  if (loading && !data) return <Loading label="Loading your certificates" />;
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data || data.length === 0) return null;
  return (
    <section aria-labelledby="certificates-heading" className="flex flex-col gap-3">
      <h2 id="certificates-heading" className="text-xl font-semibold">
        Certificates
      </h2>
      <CertificateList certificates={data} />
    </section>
  );
}

function HolderClaims({ address }: { address: string }): JSX.Element {
  const { data, error, loading, reload } = useAsync(() => listClaims("holder", address), [address]);

  if (loading && !data) return <Loading label="Loading your claims" />;
  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data || data.length === 0) {
    return (
      <EmptyState
        title="You haven't submitted any experiences yet"
        description="When you submit an experience and the issuer approves it, your certificate appears here."
        action={<ButtonLink to="/credentials/new">Submit an experience</ButtonLink>}
      />
    );
  }
  return (
    <section aria-labelledby="claims-heading" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="claims-heading" className="text-xl font-semibold">
          Claims
        </h2>
        <ButtonLink to="/credentials/new" variant="secondary">
          Submit an experience
        </ButtonLink>
      </div>
      <ClaimList claims={data} party="issuer" hrefFor={(c) => `/claims/${c.claimHash}`} />
    </section>
  );
}

export function Credentials(): JSX.Element {
  useDocumentTitle("My credentials");
  const { address } = useWallet();
  return (
    <PageColumn>
      <h1 className="text-3xl font-semibold">My credentials</h1>
      <RequireWallet reason="Connect QoreX to see the experiences you've submitted and the certificates you hold.">
        <KeyNotice />
        {address && <HolderCertificates address={address} />}
        {address && <HolderClaims address={address} />}
      </RequireWallet>
    </PageColumn>
  );
}
