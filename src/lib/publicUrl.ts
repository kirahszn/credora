/** Browser-only: the public base URL for shared links (VITE_PUBLIC_URL, else this page's origin). */
import { resolveBaseUrl, verificationLink } from "./share.js";

export function publicBaseUrl(): string {
  return resolveBaseUrl(import.meta.env.VITE_PUBLIC_URL, window.location.origin);
}

export function publicVerificationLink(certId: string): string {
  return verificationLink(certId, publicBaseUrl());
}
