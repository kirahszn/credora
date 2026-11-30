import type { ComponentType } from "react";

import { BanIcon, CheckIcon, ClockIcon, CrossIcon } from "./Icons.js";

export type ClaimStatus = "pending" | "approved" | "rejected" | "revoked";

/** Text on tint with a matching 1px border; always icon + text. */
const STYLES: Record<ClaimStatus, { label: string; className: string; Icon: ComponentType<{ size?: number }> }> = {
  pending: { label: "Pending", className: "border-pending/30 bg-pending-tint text-pending", Icon: ClockIcon },
  approved: { label: "Issued", className: "border-verified/30 bg-verified-tint text-verified", Icon: CheckIcon },
  rejected: { label: "Rejected", className: "border-revoked/30 bg-revoked-tint text-revoked", Icon: CrossIcon },
  revoked: { label: "Revoked", className: "border-revoked/30 bg-revoked-tint text-revoked", Icon: BanIcon },
};

export function StatusPill({ status }: { status: ClaimStatus }): JSX.Element {
  const { label, className, Icon } = STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${className}`}
    >
      <Icon size={13} />
      {label}
    </span>
  );
}
