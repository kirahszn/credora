import { useParams } from "react-router";

import { ButtonLink } from "../components/Button.js";
import { ClaimDetailsView } from "../features/ClaimDetailsView.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { getClaim } from "../lib/api.js";
import { sameAddress } from "../lib/address.js";
import { PageColumn } from "../layout/AppShell.js";
import { useWallet } from "../state/wallet.js";
import { ClaimNotFound } from "./ClaimNotFound.js";

/** /claims/:claimId — public details of one claim. */
export function ClaimDetails(): JSX.Element {
  const { claimId = "" } = useParams();
  const { address } = useWallet();
  const { data: claim, error, loading, reload } = useAsync(() => getClaim(claimId.toLowerCase()), [claimId]);
  useDocumentTitle(claim ? claim.title : "Claim");

  if (loading && claim === undefined) {
    return (
      <PageColumn>
        <Loading label="Loading the claim" />
      </PageColumn>
    );
  }
  if (error) {
    return (
      <PageColumn>
        <h1 className="text-3xl font-semibold">Claim</h1>
        <LoadError message={error} onRetry={reload} />
      </PageColumn>
    );
  }
  if (!claim) return <ClaimNotFound backTo="/credentials" backLabel="Go to my credentials" />;

  const isIssuer = address !== null && sameAddress(address, claim.issuer);
  return (
    <PageColumn>
      <ClaimDetailsView claim={claim} />
      {claim.status === "approved" && claim.certHash && (
        <div>
          <ButtonLink to={`/certificates/${claim.certHash}`}>View the certificate</ButtonLink>
        </div>
      )}
      {isIssuer && claim.status === "pending" && (
        <div>
          <ButtonLink to={`/inbox/${claim.claimHash}`}>Review this claim</ButtonLink>
        </div>
      )}
    </PageColumn>
  );
}
