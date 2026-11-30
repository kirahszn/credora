import { useEffect, useState, type ReactNode } from "react";

import { Button } from "../components/Button.js";
import { CheckIcon, CopyIcon } from "../components/Icons.js";
import { Panel } from "../components/Panel.js";
import { Spinner } from "../components/Spinner.js";
import { publicVerificationLink } from "../lib/publicUrl.js";
import { qrDataUrl } from "../lib/share.js";

type CopyState = "idle" | "copied" | "failed";

function canShare(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

type SharePanelProps = {
  certId: string;
  title: string;
  /** Narrow sidebar card: stacked layout, full-width buttons. */
  compact?: boolean;
  /** Extra actions shown with the others (e.g. "Download certificate file"). */
  extraActions?: ReactNode;
};

/** Link, copy, QR (view + PNG download) and the system share sheet for one certificate. */
export function SharePanel({ certId, title, compact = false, extraActions }: SharePanelProps): JSX.Element {
  const link = publicVerificationLink(certId);
  const [qr, setQr] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  const [copy, setCopy] = useState<CopyState>("idle");

  useEffect(() => {
    let active = true;
    setQr(null);
    setQrError(false);
    qrDataUrl(link)
      .then((url) => active && setQr(url))
      .catch(() => active && setQrError(true));
    return () => {
      active = false;
    };
  }, [link]);

  useEffect(() => {
    if (copy === "idle") return;
    const id = window.setTimeout(() => setCopy("idle"), 1800);
    return () => window.clearTimeout(id);
  }, [copy]);

  async function copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(link);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  }

  function downloadQr(): void {
    if (!qr) return;
    const a = document.createElement("a");
    a.href = qr;
    a.download = `credora-certificate-${certId.slice(0, 12)}-qr.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function share(): Promise<void> {
    try {
      await navigator.share({ title: `Credora certificate: ${title}`, text: `Check this certificate: ${title}`, url: link });
    } catch {
      // Dismissed or not allowed; nothing to do.
    }
  }

  const qrTile = (
    // The QR stays dark-on-light, on a light tile, so phone cameras read it reliably.
    <div className={`paper w-full rounded-panel border border-line bg-doc-paper p-2 ${compact ? "max-w-52" : "max-w-60 sm:w-60"}`}>
      {qr ? (
        <img src={qr} alt={`QR code for ${link}`} width={240} height={240} className="aspect-square w-full" />
      ) : (
        <div className="flex aspect-square w-full items-center justify-center text-sm text-doc-muted">
          {qrError ? "QR code couldn't be made." : <Spinner label="Making the QR code" />}
        </div>
      )}
    </div>
  );

  const copyButton = (
    <Button variant="secondary" onClick={() => void copyLink()}>
      {copy === "copied" ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
      <span aria-live="polite">{copy === "copied" ? "Copied" : copy === "failed" ? "Copy failed" : "Copy link"}</span>
    </Button>
  );

  if (compact) {
    return (
      <section id="share" aria-labelledby="share-heading" className="scroll-mt-24">
        <Panel>
          <h2 id="share-heading" className="text-base font-semibold">
            Share
          </h2>
          <p className="mt-1 text-sm text-secondary">Anyone can scan this to check the certificate. No account needed.</p>
          <div className="mt-4 flex flex-col gap-3 [&>button]:w-full">
            <a href={link} className="font-mono text-xs break-all">
              {link}
            </a>
            {copyButton}
            <div className="flex justify-center">{qrTile}</div>
            <Button variant="secondary" onClick={downloadQr} disabled={!qr}>
              Download QR code
            </Button>
            {extraActions}
            {canShare() && (
              <Button variant="ghost" onClick={() => void share()}>
                Share…
              </Button>
            )}
          </div>
        </Panel>
      </section>
    );
  }

  return (
    <section id="share" aria-labelledby="share-heading" className="scroll-mt-6">
      <Panel>
        <h2 id="share-heading" className="text-lg font-semibold">
          Share
        </h2>
        <p className="mt-1 text-sm text-secondary">Anyone can scan this to check the certificate. No account needed.</p>

        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex shrink-0 justify-center sm:justify-start">
            {/* The QR stays dark-on-light, on a light tile, so phone cameras read it reliably. */}
            <div className="paper w-full max-w-60 rounded-panel border border-line bg-doc-paper p-2 sm:w-60">
              {qr ? (
                <img src={qr} alt={`QR code for ${link}`} width={240} height={240} className="aspect-square w-full" />
              ) : (
                <div className="flex aspect-square w-full items-center justify-center text-sm text-doc-muted">
                  {qrError ? "QR code couldn't be made." : <Spinner label="Making the QR code" />}
                </div>
              )}
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div>
              <p className="text-sm text-secondary">Verification link</p>
              <a href={link} className="font-mono text-sm break-all">
                {link}
              </a>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap [&>button]:w-full sm:[&>button]:w-auto">
              <Button variant="secondary" onClick={() => void copyLink()}>
                {copy === "copied" ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                <span aria-live="polite">{copy === "copied" ? "Copied" : copy === "failed" ? "Copy failed" : "Copy link"}</span>
              </Button>
              <Button variant="secondary" onClick={downloadQr} disabled={!qr}>
                Download QR code
              </Button>
              {canShare() && (
                <Button variant="ghost" onClick={() => void share()}>
                  Share…
                </Button>
              )}
            </div>
          </div>
        </div>
      </Panel>
    </section>
  );
}
