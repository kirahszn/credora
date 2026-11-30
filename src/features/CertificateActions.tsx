import { useState } from "react";

import { Button, ButtonLink } from "../components/Button.js";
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

export function CertificateActions({
  certificate,
  payload,
  description,
  onRevoked,
}: {
  certificate: Certificate;
  payload: CertificatePayload;
  description: string | null;
  onRevoked: (certificate: Certificate) => void;
}): JSX.Element {
  const { address, refresh } = useWallet();
  const flow = useMemoTxFlow();
  const key = revokeTxKey(certificate.certHash);
  const [open, setOpen] = useState(() => hasStoredTx(key));

  const canRevoke = address !== null && sameAddress(address, certificate.issuer) && !certificate.revoked;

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
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <ButtonLink to={`/verify/${certificate.certHash}`} className="w-full sm:w-auto">
          Open verification page
        </ButtonLink>
        <Button
          variant="secondary"
          className="w-full sm:w-auto"
          onClick={() => downloadCertificateFile(certificate, payload, description)}
        >
          Download certificate file
        </Button>
        {canRevoke && !open && (
          <Button variant="ghost" className="w-full sm:w-auto" onClick={() => setOpen(true)} disabled={flow.busy}>
            Revoke certificate
          </Button>
        )}
      </div>
      {canRevoke && open && (
        <TxPanel
          flow={flow}
          steps={REVOKE_STEPS}
          explanation="Revoking marks this certificate as no longer valid. The original record stays on QoreChain. Sends 1 uqor to the holder."
          confirmLabel="Yes, revoke"
          onRun={() => void revoke()}
          onCancel={() => setOpen(false)}
          onDiscard={() => flow.discard(key)}
        />
      )}
    </div>
  );
}
