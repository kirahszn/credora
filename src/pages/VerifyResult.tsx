import { useParams } from "react-router";

import { ButtonLink } from "../components/Button.js";
import { EmptyState } from "../components/EmptyState.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { PageColumn } from "../layout/AppShell.js";

// Dev note: on-chain lookup and the five checks arrive in Stage 8. Until then
// every ID resolves to "not found"; never render passing checks here.
export function VerifyResult(): JSX.Element {
  const { certId = "" } = useParams();
  useDocumentTitle("Certificate not found");

  return (
    <PageColumn>
      <EmptyState
        headingLevel={1}
        title="Certificate not found"
        description={
          <>
            No certificate with the ID <span className="break-all font-medium text-ink">“{certId}”</span> was found.
            Check that the link or ID was copied in full.
          </>
        }
        action={
          <ButtonLink to="/verify" variant="secondary">
            Check another certificate
          </ButtonLink>
        }
      />
    </PageColumn>
  );
}
