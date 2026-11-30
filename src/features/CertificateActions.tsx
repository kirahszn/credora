import { useState } from "react";

import { Button } from "../components/Button.js";
import { Panel } from "../components/Panel.js";
import { revokeCertificate } from "../lib/api.js";
import { sameAddress } from "../lib/address.js";
import { revokeMemo, type CertificatePayload } from "../lib/canonical.js";
import type { Certificate } from "../lib/claimRules.js";
import { buildCertificateFile } from "../lib/verify.js";
import { useWallet } from "../state/wallet.js";
import { TxPanel } from "./TxPanel.js";
import { useMemoTxFlow } from "./useMemoTxFlow.js";

const REVOKE_STEPS: [string, string, string] = ["Approve in QoreX", "Confirming on QoreChain", "Recording the revocation"];
const revokeTxKey = (certHash: string): string => `credora:revoke-tx:${certHash}`;

function hasStoredTx(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

/** Saves the certificate as a JSON file a verifier can upload on /verify. */
function downloadCertificateFile(certificate: Certificate, payload: CertificatePayload, description: string | null): void {
  const file = buildCertificateFile({
    certId: certificate.certHash,
    payload,
    description,
    issueTx: certificate.issueTx,
    issuerPqcPubkeySha256: certificate.issuerPqcPubkeySha256,
  });
  const blob = new Blob([`${JSON.stringify(file, null, 2)}\n`], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `credora-certificate-${certificate.certHash.slice(0, 12)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function DownloadCertificateFileButton({
  certificate,
  payload,
  description,
}: {
  certificate: Certificate;
  payload: CertificatePayload;
  description: string | null;
}): JSX.Element {
  return (
    <Button variant="secondary" onClick={() => downloadCertificateFile(certificate, payload, description)}>
      Download certificate file
    </Button>
  );
}

/** Issuer-only card: revoke with the existing confirm flow. Renders nothing for anyone else. */
export function ManageCard({
  certificate,
  onRevoked,
}: {
  certificate: Certificate;
  onRevoked: (certificate: Certificate) => void;
}): JSX.Element | null {
  const { address, refresh } = useWallet();
  const flow = useMemoTxFlow();
  const key = revokeTxKey(certificate.certHash);
  const [open, setOpen] = useState(() => hasStoredTx(key));

  const canRevoke = address !== null && sameAddress(address, certificate.issuer) && !certificate.revoked;
  if (!canRevoke) return null;

  async function revoke(): Promise<void> {
    const saved = await flow.run(key, {
      from: certificate.issuer,
      to: certificate.holder,
      memo: revokeMemo(certificate.certHash),
      save: (txHash) => revokeCertificate(certificate.certHash, txHash),
    });
    if (saved) {
      setOpen(false);
      void refresh();
      onRevoked(saved);
    }
  }

  return (
    <Panel>
      <h2 className="text-base font-semibold">Manage</h2>
      <p className="mt-1 text-sm text-secondary">You issued this credential.</p>
      <div className="mt-4">
        {open ? (
          <TxPanel
            flow={flow}
            steps={REVOKE_STEPS}
            explanation="Revoking marks this certificate as no longer valid. The original record stays on QoreChain. Sends 1 uqor to the holder."
            confirmLabel="Yes, revoke"
            onRun={() => void revoke()}
            onCancel={() => setOpen(false)}
            onDiscard={() => flow.discard(key)}
          />
        ) : (
          <Button variant="danger" className="w-full" onClick={() => setOpen(true)} disabled={flow.busy}>
            Revoke credential
          </Button>
        )}
      </div>
    </Panel>
  );
}
