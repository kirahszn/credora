import { useParams } from "react-router";

import { ButtonLink } from "../components/Button.js";
import { EmptyState } from "../components/EmptyState.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { PageColumn } from "../layout/AppShell.js";

type ClaimNotFoundProps = { backTo: string; backLabel: string };

// Placeholder for /claims/:claimId and /inbox/:claimId. Claim lookup arrives
// in a later stage, so every ID resolves to "not found" for now.
export function ClaimNotFound({ backTo, backLabel }: ClaimNotFoundProps): JSX.Element {
  const { claimId = "" } = useParams();
  useDocumentTitle("Claim not found");
  return (
    <PageColumn>
      <EmptyState
        headingLevel={1}
        title="Claim not found"
        description={
          <>
            No claim with the ID <span className="break-all font-medium text-ink">“{claimId}”</span> was found.
          </>
        }
        action={
          <ButtonLink to={backTo} variant="secondary">
            {backLabel}
          </ButtonLink>
        }
      />
    </PageColumn>
  );
}

export function ClaimDetails(): JSX.Element {
  return <ClaimNotFound backTo="/credentials" backLabel="Go to my credentials" />;
}

export function InboxClaim(): JSX.Element {
  return <ClaimNotFound backTo="/inbox" backLabel="Go to the issuer inbox" />;
}
