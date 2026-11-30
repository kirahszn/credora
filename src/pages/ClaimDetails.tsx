import { useParams } from "react-router";

import { AddressChip } from "../components/AddressChip.js";
import { ButtonLink } from "../components/Button.js";
import { Panel } from "../components/Panel.js";
import { StatusPill } from "../components/StatusPill.js";
import { ClaimHistory } from "../features/ClaimHistory.js";
import { LoadError, Loading } from "../features/LoadState.js";
import { DefRow, PageHeader } from "../features/workspace.js";
import { useAsync } from "../hooks/useAsync.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { getCertificate, getClaim } from "../lib/api.js";
import { sameAddress } from "../lib/address.js";
import { CATEGORY_LABELS } from "../lib/canonical.js";
import { formatDate, formatDateRange } from "../lib/format.js";
import { useWallet } from "../state/wallet.js";
import { ClaimNotFound } from "./ClaimNotFound.js";

/** /claims/:claimId — one claim: details, history and its certificate if issued. */
export function ClaimDetails(): JSX.Element {
  const { claimId = "" } = useParams();
  const { address } = useWallet();
  const { data: claim, error, loading, reload } = useAsync(() => getClaim(claimId.toLowerCase()), [claimId]);
  // The certificate (if any) holds the revoke transaction for the history.
  const certState = useAsync(claim?.certHash ? () => getCertificate(claim.certHash as string) : null, [claim?.certHash]);
  useDocumentTitle(claim ? claim.title : "Claim");

  if (loading && claim === undefined) return <Loading label="Loading the claim" />;
  if (error) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Claim" />
        <LoadError message={error} onRetry={reload} />
      </div>
    );
  }
  if (!claim) return <ClaimNotFound backTo="/credentials" backLabel="Go to my credentials" />;

  const isIssuer = address !== null && sameAddress(address, claim.issuer);
  const certificate = certState.data?.certificate ?? null;

  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <PageHeader
        title={claim.title}
        meta={
          <>
            <StatusPill status={claim.status} />
            <span>Submitted {formatDate(claim.createdAt)}</span>
          </>
        }
        actions={
          claim.certHash ? (
            <ButtonLink to={`/certificates/${claim.certHash}`}>View certificate</ButtonLink>
          ) : isIssuer && claim.status === "pending" ? (
            <ButtonLink to={`/inbox/${claim.claimHash}`}>Review this claim</ButtonLink>
          ) : undefined
        }
      />

      <Panel>
        <dl className="-my-3 divide-y divide-line">
          <DefRow label="Holder">
            <AddressChip address={claim.holder} />
          </DefRow>
          <DefRow label="Issuer">
            <AddressChip address={claim.issuer} />
          </DefRow>
          <DefRow label="Category">{CATEGORY_LABELS[claim.category]}</DefRow>
          <DefRow label="Dates">{formatDateRange(claim.startDate, claim.endDate)}</DefRow>
          <DefRow label="Submitted">{formatDate(claim.createdAt)}</DefRow>
          <DefRow label="Description">
            <p className="whitespace-pre-wrap">{claim.description}</p>
          </DefRow>
        </dl>
      </Panel>

      <ClaimHistory claim={claim} certificate={certificate} />
    </div>
  );
}
