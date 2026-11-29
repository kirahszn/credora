import { useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";

import { Button } from "../components/Button.js";
import { DateField } from "../components/DateField.js";
import { AlertIcon } from "../components/Icons.js";
import { Panel } from "../components/Panel.js";
import { Select, type SelectOption } from "../components/Select.js";
import { StepProgress } from "../components/StepProgress.js";
import { TechnicalDetails } from "../components/TechnicalDetails.js";
import { TextArea } from "../components/TextArea.js";
import { TextField } from "../components/TextField.js";
import { progressSteps, useMemoTxFlow } from "../features/useMemoTxFlow.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { createClaim } from "../lib/api.js";
import { CATEGORIES, CATEGORY_LABELS, claimMemo, digestClaim, isCategory } from "../lib/canonical.js";
import {
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  TITLE_MAX,
  TITLE_MIN,
  validateClaimInput,
  type ClaimInput,
} from "../lib/claimRules.js";
import { PageColumn } from "../layout/AppShell.js";
import { KeyNotice } from "../layout/KeyNotice.js";
import { RequireWallet } from "../layout/RequireWallet.js";
import { useWallet } from "../state/wallet.js";

const CATEGORY_OPTIONS: SelectOption[] = CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }));

const STEP_LABELS: [string, string, string] = ["Approve in QoreX", "Confirming on QoreChain", "Saving your claim"];

type FormValues = Omit<ClaimInput, "holder" | "endDate"> & { endDate: string };
type FormField = keyof FormValues;

const EMPTY: FormValues = { title: "", category: "", issuer: "", startDate: "", endDate: "", description: "" };

const storageKeyFor = (claimHash: string): string => `credora:claim-tx:${claimHash}`;

function ClaimForm({ connected }: { connected: string }): JSX.Element {
  const navigate = useNavigate();
  const { refresh } = useWallet();
  const flow = useMemoTxFlow();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<FormValues>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>({});
  const [attempted, setAttempted] = useState(false);
  const [claimHash, setClaimHash] = useState<string | null>(null);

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

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    setAttempted(true);
    if (Object.keys(errors).length > 0 || !isCategory(input.category)) {
      window.setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }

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
  }

  const showProgress = state.step !== "idle" || state.failedAt !== null;
  const alreadySubmitted = state.error !== null && /already been submitted/i.test(state.error);
  const submitLabel = busy
    ? STEP_LABELS[["signing", "confirming", "saving"].indexOf(state.step)]
    : state.txHash && state.failedAt === "saving"
      ? "Try saving again"
      : state.txHash && state.failedAt === "confirming"
        ? "Check again"
        : "Submit for approval";

  return (
    <form ref={formRef} onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-5">
      <fieldset disabled={locked} className="flex flex-col gap-5">
        <legend className="sr-only">Experience details</legend>
        <TextField
          label="Title"
          placeholder="For example, Frontend Engineer"
          hint={`${TITLE_MIN} to ${TITLE_MAX} characters.`}
          maxLength={TITLE_MAX}
          error={show("title")}
          {...bind("title")}
        />
        <Select
          label="Category"
          placeholder="Choose a category"
          options={CATEGORY_OPTIONS}
          error={show("category")}
          {...bind("category")}
        />
        <TextField
          label="Issuer address"
          hint="The QoreChain address of the person or organisation who can confirm this. It can't be your own."
          placeholder="qor1…"
          autoComplete="off"
          spellCheck={false}
          className="font-mono"
          error={show("issuer")}
          {...bind("issuer")}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <DateField label="Start date" error={show("startDate")} {...bind("startDate")} />
          <DateField
            label="End date"
            optional
            hint="Leave empty if it's still ongoing."
            min={values.startDate || undefined}
            error={show("endDate")}
            {...bind("endDate")}
          />
        </div>
        <TextArea
          label="Description"
          hint={`What you did, in a few sentences (${DESCRIPTION_MIN} to ${DESCRIPTION_MAX} characters). The issuer sees this when they review it.`}
          maxLength={DESCRIPTION_MAX}
          error={show("description")}
          {...bind("description")}
        />
      </fieldset>

      <div className="flex flex-col gap-4 border-t border-line pt-5">
        <p className="text-sm text-ink-muted">
          Submitting sends 1 uqor from your wallet to the issuer, with a memo that fingerprints this claim. QoreX signs it
          with both your classical and your post-quantum key; that signed transaction is your proof of submission.
        </p>

        {showProgress && <StepProgress steps={progressSteps(state, STEP_LABELS)} />}

        {state.error && (
          <div role="alert" className="flex items-start gap-2 rounded-panel border border-seal-red/50 bg-surface px-4 py-3">
            <AlertIcon className="mt-1 shrink-0 text-seal-red" />
            <div className="flex flex-col gap-2 text-sm">
              <p>{state.error}</p>
              {state.txHash && state.failedAt === "saving" && !state.permanent && (
                <p className="text-ink-muted">
                  Your transaction is already on QoreChain, so trying again won't send another one.
                </p>
              )}
              {alreadySubmitted && claimHash && <Link to={`/claims/${claimHash}`}>Open the existing claim</Link>}
              <TechnicalDetails detail={state.detail} />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={busy} disabled={state.step === "done"}>
            {submitLabel}
          </Button>
          {state.permanent && state.txHash && (
            <Button variant="ghost" onClick={discardAndEdit}>
              Discard and edit
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}

export function NewClaim(): JSX.Element {
  useDocumentTitle("Submit an experience");
  const { address } = useWallet();
  return (
    <PageColumn>
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold">Submit an experience</h1>
        <p className="text-ink-muted">
          Describe what you did and name who can confirm it. Once they approve it, it becomes a certificate anyone can
          check.
        </p>
      </div>
      <RequireWallet reason="Connect QoreX so the experience is submitted from your address.">
        <KeyNotice />
        <Panel>{address && <ClaimForm key={address} connected={address} />}</Panel>
      </RequireWallet>
    </PageColumn>
  );
}
