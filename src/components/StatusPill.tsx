import type { ComponentType } from "react";

import { BanIcon, CheckIcon, ClockIcon, CrossIcon } from "./Icons.js";

export type ClaimStatus = "pending" | "approved" | "rejected" | "revoked";

const STYLES: Record<ClaimStatus, { label: string; className: string; Icon: ComponentType<{ size?: number }> }> = {
  pending: { label: "Pending", className: "border-ochre text-ochre", Icon: ClockIcon },
  approved: { label: "Issued", className: "border-seal-green text-seal-green", Icon: CheckIcon },
  rejected: { label: "Rejected", className: "border-seal-red text-seal-red", Icon: CrossIcon },
  revoked: { label: "Revoked", className: "border-seal-red text-seal-red", Icon: BanIcon },
};

export function StatusPill({ status }: { status: ClaimStatus }): JSX.Element {
  const { label, className, Icon } = STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-control border bg-transparent px-2 py-0.5 text-sm font-medium ${className}`}
    >
      <Icon size={14} />
      {label}
    </span>
  );
}
