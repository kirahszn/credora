import { EmptyState } from "../components/EmptyState.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { PageColumn } from "../layout/AppShell.js";
import { KeyNotice } from "../layout/KeyNotice.js";
import { RequireWallet } from "../layout/RequireWallet.js";

export function Inbox(): JSX.Element {
  useDocumentTitle("Issuer inbox");
  return (
    <PageColumn>
      <h1 className="text-3xl font-semibold">Issuer inbox</h1>
      <RequireWallet reason="Connect QoreX to see experiences that name your address as the issuer.">
        <KeyNotice />
        <EmptyState
          title="No claims are waiting for you"
          description="When someone names your address as the issuer of an experience, it appears here for you to review."
        />
      </RequireWallet>
    </PageColumn>
  );
}
