/**
 * Real testnet evidence shown on the homepage. Update these before submission.
 * Every value here must be a real QoreChain transaction or Credora certificate.
 */

export type EvidenceRow = { label: string; txHash: string };

export const EVIDENCE: EvidenceRow[] = [
  {
    label: "First hybrid-signed transaction",
    txHash: "BA84C602CF29AA463376972B09190756E8DC9A6F38D9FD9F9CEDFFFF674F07EA",
  },
  {
    label: "Certificate issued",
    txHash: "3DA296DDEB92F0826A49A2630F3CB0202C044802E348512683BB61A7E52B9952",
  },
  {
    label: "Certificate revoked",
    txHash: "DA1AD995FF6C894871B522B902CC75E55FB17C10362CB15B6117B16AF2EB009E",
  },
];

/** Demo certificates for "Try it yourself". Leave an ID empty to hide its button. */
export const DEMO_CERTIFICATES = {
  /** A certificate that has been revoked on chain. */
  revoked: "c8c54a229c8f28bd1307c41b7d4e5a200ffbac99d4f24fbb13edc179a1375ffc",
  /** A clean, valid demo certificate. Empty until one is issued. */
  valid: "",
};
