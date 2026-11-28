import { EmptyState } from "../components/EmptyState.js";
import { CheckCertificateForm } from "../features/CheckCertificateForm.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { PageColumn } from "../layout/AppShell.js";

// Dev note: real verification arrives in Stage 8. This page only collects the
// link or ID and routes to /verify/:certId.
export function Verify(): JSX.Element {
  useDocumentTitle("Check a certificate");
  return (
    <PageColumn>
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold">Check a certificate</h1>
        <p className="text-ink-muted">
          Paste the link you were sent, or just the certificate ID. You don't need an account or a wallet.
        </p>
      </div>
      <CheckCertificateForm />
      <EmptyState
        title="Nothing checked yet"
        description="Once you paste a link or ID, you'll see each check pass or fail, with a plain explanation of what it means."
      />
    </PageColumn>
  );
}
