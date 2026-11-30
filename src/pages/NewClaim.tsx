import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";

import { AddressChip } from "../components/AddressChip.js";
import { Button } from "../components/Button.js";
import { DateField } from "../components/DateField.js";
import { HashText } from "../components/HashText.js";
import { AlertIcon } from "../components/Icons.js";
import { Panel } from "../components/Panel.js";
import { Select, type SelectOption } from "../components/Select.js";
import { StepProgress } from "../components/StepProgress.js";
import { TechnicalDetails } from "../components/TechnicalDetails.js";
import { TextArea } from "../components/TextArea.js";
import { TextField } from "../components/TextField.js";
import { progressSteps, useMemoTxFlow } from "../features/useMemoTxFlow.js";
import { DefRow, PageHeader } from "../features/workspace.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { createClaim } from "../lib/api.js";
import { CATEGORIES, CATEGORY_LABELS, claimMemo, digestClaim, isCategory } from "../lib/canonical.js";
import {
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  TITLE_MAX,
  validateClaimInput,
  type ClaimInput,
} from "../lib/claimRules.js";
import { formatDateRange } from "../lib/format.js";
import { KeyNotice } from "../layout/KeyNotice.js";
import { RequireWallet } from "../layout/RequireWallet.js";
import { useWallet } from "../state/wallet.js";

const CATEGORY_OPTIONS: SelectOption[] = CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }));

const STEP_LABELS: [string, string, string] = ["Approve in QoreX", "Confirming on QoreChain", "Saving your claim"];

type FormValues = Omit<ClaimInput, "holder" | "endDate"> & { endDate: string };
type FormField = keyof FormValues;

const EMPTY: FormValues = { title: "", category: "", issuer: "", startDate: "", endDate: "", description: "" };

const storageKeyFor = (claimHash: string): string => `credora:claim-tx:${claimHash}`;

function FormSection({ title, hint, children }: { title: string; hint: string; children: ReactNode }): JSX.Element {
  return (
    <fieldset className="flex flex-col gap-4 border-t border-line pt-6 first:border-t-0 first:pt-0">
      <legend className="contents">
        <span className="block text-base font-semibold">{title}</span>
      </legend>
      <p className="-mt-2 text-sm text-secondary">{hint}</p>
      {children}
    </fieldset>
  );
}

function ClaimForm({ connected }: { connected: string }): JSX.Element {
  const navigate = useNavigate();
  const { refresh } = useWallet();
  const flow = useMemoTxFlow();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<FormValues>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>({});
  const [attempted, setAttempted] = useState(false);
  const [claimHash, setClaimHash] = useState<string | null>(null);
  const [ongoing, setOngoing] = useState(false);
  const [step, setStep] = useState<"edit" | "review">("edit");
  /** The claim fingerprint for the review step: computed with the existing canonical function, display only. */
  const [fingerprint, setFingerprint] = useState<string | null>(null);

  const input: ClaimInput = useMemo(
    () => ({ ...values, holder: connected, endDate: values.endDate || null }),
    [values, connected],
  );
  const errors = useMemo(() => validateClaimInput(input), [input]);
  const show = (key: FormField): string | undefined => (touched[key] || attempted ? errors[key] : undefined);

  const { state, busy } = flow;
  // Once a transaction exists for this claim, its fields are frozen: the memo commits to them.
  const locked = busy || state.txHash !== null;

  const bind = (key: FormField) => ({
    name: key,
    value: values[key],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: e.target.value })),
    onBlur: () => setTouched((t) => ({ ...t, [key]: true })),
  });

  async function onContinue(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setAttempted(true);
    if (Object.keys(errors).length > 0 || !isCategory(input.category)) {
      window.setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    const digest = await digestClaim({ ...input, category: input.category });
    setFingerprint(digest.claimHash);
    setStep("review");
    window.scrollTo({ top: 0 });
  }

  // Unchanged submit flow: same digest, storage key, memo and save call as before.
  async function onSign(): Promise<void> {
    if (busy) return;
    if (Object.keys(errors).length > 0 || !isCategory(input.category)) return;
    const digest = await digestClaim({ ...input, category: input.category });
    setClaimHash(digest.claimHash);
    const saved = await flow.run(storageKeyFor(digest.claimHash), {
      from: digest.claim.holder,
      to: digest.claim.issuer,
      memo: claimMemo(digest.claimHash),
      save: (txHash) => createClaim({ ...digest.claim, txHash }),
    });
    if (saved) {
      void refresh();
      navigate(`/claims/${saved.claimHash}`);
    }
  }

  function discardAndEdit(): void {
    if (claimHash) flow.discard(storageKeyFor(claimHash));
    setClaimHash(null);
    setStep("edit");
  }

  const showProgress = state.step !== "idle" || state.failedAt !== null;
  const alreadySubmitted = state.error !== null && /already been submitted/i.test(state.error);
  const signLabel = busy
    ? STEP_LABELS[["signing", "confirming", "saving"].indexOf(state.step)]
    : state.txHash && state.failedAt === "saving"
      ? "Try saving again"
      : state.txHash && state.failedAt === "confirming"
        ? "Check again"
        : "Sign and submit";
  const descriptionLength = values.description.trim().length;

  if (step === "review") {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Review and sign</h2>
          <p className="text-sm text-secondary">This exact information is what gets signed.</p>
        </div>
        <dl className="divide-y divide-line rounded-panel border border-line px-5">
          <DefRow label="Title">{input.title.trim()}</DefRow>
          <DefRow label="Category">{isCategory(input.category) ? CATEGORY_LABELS[input.category] : ""}</DefRow>
          <DefRow label="Issuer">
            <AddressChip address={input.issuer.trim()} />
          </DefRow>
          <DefRow label="Dates">{formatDateRange(input.startDate, input.endDate)}</DefRow>
          <DefRow label="Description">
            <p className="whitespace-pre-wrap">{input.description.trim()}</p>
          </DefRow>
          <DefRow label="Claim fingerprint">{fingerprint && <HashText value={fingerprint} full className="text-sm" />}</DefRow>
        </dl>
        <p className="text-sm text-secondary">
          Signing sends 1 uqor plus a small network fee from your wallet to the issuer, with a memo that carries this
          fingerprint. QoreX signs it with both your classical and your post-quantum key.
        </p>

        {showProgress && <StepProgress steps={progressSteps(state, STEP_LABELS)} />}

        {state.error && (
          <div role="alert" className="flex items-start gap-2 rounded-panel border border-revoked/40 bg-revoked-tint px-4 py-3">
            <AlertIcon className="mt-1 shrink-0 text-revoked" />
            <div className="flex flex-col gap-2 text-sm">
              <p>{state.error}</p>
              {state.txHash && state.failedAt === "saving" && !state.permanent && (
                <p className="text-secondary">Your transaction is already on QoreChain, so trying again won't send another one.</p>
              )}
              {alreadySubmitted && claimHash && <Link to={`/claims/${claimHash}`}>Open the existing claim</Link>}
              <TechnicalDetails detail={state.detail} />
            </div>
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {state.permanent && state.txHash ? (
            <Button variant="ghost" onClick={discardAndEdit}>
              Discard and edit
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => setStep("edit")} disabled={locked}>
              Edit
            </Button>
          )}
          <Button onClick={() => void onSign()} loading={busy} disabled={state.step === "done"}>
            {signLabel}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={(e) => void onContinue(e)} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-6" aria-disabled={locked || undefined}>
        <FormSection title="What you did" hint="The experience you want someone to confirm.">
          <TextField
            label="Title"
            placeholder="Frontend engineer"
            hint="How it would appear on a CV, e.g. Frontend engineer"
            maxLength={TITLE_MAX}
            disabled={locked}
            error={show("title")}
            {...bind("title")}
          />
          <Select
            label="Category"
            placeholder="Choose a category"
            options={CATEGORY_OPTIONS}
            disabled={locked}
            error={show("category")}
            {...bind("category")}
          />
        </FormSection>

        <FormSection title="Who can confirm it" hint="One person or organisation with a QoreChain address.">
          <TextField
            label="Issuer address"
            hint="The QoreChain address of the person or organisation who can vouch for this. They'll see your claim in their inbox."
            placeholder="qor1…"
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
            disabled={locked}
            error={show("issuer")}
            {...bind("issuer")}
          />
        </FormSection>

        <FormSection title="When" hint="Leave the end date out if you're still doing it.">
          <div className="grid gap-4 sm:grid-cols-2">
            <DateField label="Start date" disabled={locked} error={show("startDate")} {...bind("startDate")} />
            <DateField
              label="End date"
              optional
              min={values.startDate || undefined}
              disabled={locked || ongoing}
              error={ongoing ? undefined : show("endDate")}
              {...bind("endDate")}
            />
          </div>
          <label className="inline-flex min-h-11 w-fit cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={ongoing}
              disabled={locked}
              onChange={(e) => {
                const checked = e.target.checked;
                setOngoing(checked);
                // Checked maps to the existing "no end date" (null) claim.
                if (checked) setValues((v) => ({ ...v, endDate: "" }));
              }}
              className="size-5 accent-violet"
            />
            I'm still doing this
          </label>
        </FormSection>

        <FormSection title="Details" hint="What you did, in a few sentences. The issuer reads this when they review it.">
          <div className="flex flex-col gap-1">
            <TextArea
              label="Description"
              maxLength={DESCRIPTION_MAX}
              rows={6}
              disabled={locked}
              error={show("description")}
              {...bind("description")}
            />
            <p
              aria-live="polite"
              className={`text-right text-xs ${descriptionLength > 0 && descriptionLength < DESCRIPTION_MIN ? "text-pending" : "text-secondary"}`}
            >
              {descriptionLength} / {DESCRIPTION_MAX}
              {descriptionLength < DESCRIPTION_MIN ? `, at least ${DESCRIPTION_MIN}` : ""}
            </p>
          </div>
        </FormSection>
      </div>

      <div className="flex justify-end border-t border-line pt-5">
        <Button type="submit" className="w-full sm:w-auto">
          Continue
        </Button>
      </div>
    </form>
  );
}

const NEXT_STEPS = [
  "You sign the claim in QoreX (sends 1 uqor plus a small fee).",
  "The issuer reviews it.",
  "If approved, you get a certificate anyone can verify.",
];

export function NewClaim(): JSX.Element {
  useDocumentTitle("New claim");
  const { address } = useWallet();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="New claim"
        description="Describe what you did and name who can confirm it. Once they approve it, it becomes a certificate anyone can check."
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-4">
          <RequireWallet reason="Connect QoreX so the claim is submitted from your address.">
            <KeyNotice />
            <Panel>{address && <ClaimForm key={address} connected={address} />}</Panel>
          </RequireWallet>
        </div>
        <aside aria-labelledby="next-heading" className="lg:sticky lg:top-8">
          <Panel>
            <h2 id="next-heading" className="text-base font-semibold">
              What happens next
            </h2>
            <ol className="mt-4 flex flex-col gap-4">
              {NEXT_STEPS.map((text, i) => (
                <li key={text} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-violet-tint text-sm font-semibold text-violet"
                  >
                    {i + 1}
                  </span>
                  <span className="pt-0.5 text-sm">{text}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
