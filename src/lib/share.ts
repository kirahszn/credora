/** Verification links and QR codes for sharing a certificate. */
import QRCode from "qrcode";

/** "https://x.app/" -> "https://x.app"; empty/invalid -> null. */
export function normalizeBaseUrl(value: string | undefined | null): string | null {
  const text = (value ?? "").trim().replace(/\/+$/, "");
  if (!text) return null;
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? `${url.origin}${url.pathname.replace(/\/+$/, "")}` : null;
  } catch {
    return null;
  }
}

/** The configured public URL if set (and valid), else the page origin. Browser wrapper: publicUrl.ts. */
export function resolveBaseUrl(configured: string | undefined, origin: string): string {
  return normalizeBaseUrl(configured) ?? normalizeBaseUrl(origin) ?? "";
}

/** {base}/verify/{certId} */
export function verificationLink(certId: string, base: string): string {
  return `${base.replace(/\/+$/, "")}/verify/${encodeURIComponent(certId.trim().toLowerCase())}`;
}

/** Design tokens: ink on paper. */
export const QR_COLORS = { dark: "#15202B", light: "#F8F9F7" } as const;

/** PNG data URL of the QR code for `text`, with a 4-module quiet zone. */
export function qrDataUrl(text: string, size = 480): Promise<string> {
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 4,
    width: size,
    color: QR_COLORS,
  });
}
