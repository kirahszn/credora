import { useId, useMemo, useState, type FormEvent } from "react";

import { Button } from "../components/Button.js";
import { DateField } from "../components/DateField.js";
import { Panel } from "../components/Panel.js";
import { Select, type SelectOption } from "../components/Select.js";
import { TextArea } from "../components/TextArea.js";
import { TextField } from "../components/TextField.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { isQorAddress, sameAddress } from "../lib/address.js";
import { PageColumn } from "../layout/AppShell.js";
import { KeyNotice } from "../layout/KeyNotice.js";
import { RequireWallet } from "../layout/RequireWallet.js";
import { useWallet } from "../state/wallet.js";

export const CATEGORIES: SelectOption[] = [
  { value: "work", label: "Work experience" },
  { value: "education", label: "Education" },
  { value: "event", label: "Event" },
  { value: "contribution", label: "Contribution" },
  { value: "skill", label: "Skill" },
];

export const DESCRIPTION_MIN = 20;
export const DESCRIPTION_MAX = 2000;

type ClaimValues = {
  title: string;
  category: string;
  issuer: string;
  start: string;
  end: string;
  description: string;
};

type ClaimErrors = Partial<Record<keyof ClaimValues, string>>;

const EMPTY: ClaimValues = { title: "", category: "", issuer: "", start: "", end: "", description: "" };

export function validateClaim(values: ClaimValues, connected: string | null): ClaimErrors {
  const errors: ClaimErrors = {};
  if (!values.title.trim()) errors.title = "Enter a title for the experience.";
  if (!values.category) errors.category = "Choose a category.";

  const issuer = values.issuer.trim();
  if (!issuer) {
    errors.issuer = "Enter the QoreChain address of the person or organisation who can confirm this.";
  } else if (!isQorAddress(issuer)) {
    errors.issuer = "This isn't a valid QoreChain address. Check it starts with qor1 and was copied in full.";
  } else if (connected && sameAddress(issuer, connected)) {
    errors.issuer = "You can't be the issuer of your own claim.";
  }

  if (!values.start) errors.start = "Enter a start date.";
  // ISO yyyy-mm-dd strings compare correctly as text.
  if (values.start && values.end && values.end < values.start) {
    errors.end = "The end date can't be before the start date.";
  }

  const description = values.description.trim();
  if (!description) {
    errors.description = "Describe what you did, so the issuer knows what they're confirming.";
  } else if (description.length < DESCRIPTION_MIN) {
    errors.description = `Write at least ${DESCRIPTION_MIN} characters (${description.length} so far).`;
  } else if (description.length > DESCRIPTION_MAX) {
    errors.description = `Keep it to ${DESCRIPTION_MAX} characters or fewer (${description.length} now).`;
  }
  return errors;
}

function ClaimForm({ connected }: { connected: string }): JSX.Element {
  const helperId = useId();
  const [values, setValues] = useState<ClaimValues>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<keyof ClaimValues, boolean>>>({});
  const errors = useMemo(() => validateClaim(values, connected), [values, connected]);
  const show = (key: keyof ClaimValues): string | undefined => (touched[key] ? errors[key] : undefined);

  const bind = (key: keyof ClaimValues) => ({
    name: key,
    value: values[key],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: e.target.value })),
    onBlur: () => setTouched((t) => ({ ...t, [key]: true })),
  });

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    // Submitting comes in the next stage; never pretend it happened.
    event.preventDefault();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <TextField label="Title" placeholder="For example, Frontend Engineer" error={show("title")} {...bind("title")} />
      <Select
        label="Category"
        placeholder="Choose a category"
        options={CATEGORIES}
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
        <DateField label="Start date" error={show("start")} {...bind("start")} />
        <DateField
          label="End date"
          optional
          hint="Leave empty if it's still ongoing."
          min={values.start || undefined}
          error={show("end")}
          {...bind("end")}
        />
      </div>
      <TextArea
        label="Description"
        hint={`What you did, in a few sentences (${DESCRIPTION_MIN} to ${DESCRIPTION_MAX} characters). The issuer sees this when they review it.`}
        maxLength={DESCRIPTION_MAX}
        error={show("description")}
        {...bind("description")}
      />
      <div className="flex flex-col items-start gap-2 border-t border-line pt-5">
        <Button type="submit" disabled aria-describedby={helperId}>
          Submit for approval
        </Button>
        <p id={helperId} className="text-sm text-ink-muted">
          Submitting comes in the next step
        </p>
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
        <Panel>{address && <ClaimForm connected={address} />}</Panel>
      </RequireWallet>
    </PageColumn>
  );
}
