import { ButtonLink } from "../components/Button.js";
import { EmptyState } from "../components/EmptyState.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { PageColumn } from "../layout/AppShell.js";
import { KeyNotice } from "../layout/KeyNotice.js";
import { RequireWallet } from "../layout/RequireWallet.js";

export function Credentials(): JSX.Element {
  useDocumentTitle("My credentials");
  return (
    <PageColumn>
      <h1 className="text-3xl font-semibold">My credentials</h1>
      <RequireWallet reason="Connect QoreX to see the experiences you've submitted and the certificates you hold.">
        <KeyNotice />
        <EmptyState
          title="You haven't submitted any experiences yet"
          description="When you submit an experience and the issuer approves it, your certificate appears here."
          action={<ButtonLink to="/credentials/new">Submit an experience</ButtonLink>}
        />
      </RequireWallet>
    </PageColumn>
  );
}
