import { Link } from "react-router";

import { CheckIcon } from "../components/Icons.js";
import { DEMO_CERTIFICATES } from "../content/evidence.js";
import { CheckCertificateForm } from "../features/CheckCertificateForm.js";
import { CheckFileForm } from "../features/CheckFileForm.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";

const WHAT_WE_CHECK = [
  "It exists on QoreChain and hasn't been changed",
  "It was signed with the issuer's post-quantum key",
  "It hasn't been revoked",
];

export function Verify(): JSX.Element {
  useDocumentTitle("Check a credential");
  const { valid, revoked } = DEMO_CERTIFICATES;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold sm:text-4xl">Check a credential</h1>
        <p className="text-lg text-secondary">Paste a link or ID, or drop a certificate file. No account needed.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="paste-heading" className="flex flex-col gap-4 rounded-panel border border-line bg-surface p-6">
          <h2 id="paste-heading" className="text-lg font-semibold">
            Paste a link or ID
          </h2>
          <CheckCertificateForm buttonLabel="Check credential" stacked />
        </section>
        <section aria-labelledby="file-heading" className="flex flex-col gap-4 rounded-panel border border-line bg-surface p-6">
          <h2 id="file-heading" className="text-lg font-semibold">
            Check a certificate file
          </h2>
          <CheckFileForm />
        </section>
      </div>

      <section aria-labelledby="what-heading" className="flex flex-col gap-3">
        <h2 id="what-heading" className="text-lg font-semibold">
          What we check
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {WHAT_WE_CHECK.map((item) => (
            <li key={item} className="flex items-start gap-2 rounded-panel border border-line bg-surface p-4">
              <CheckIcon size={16} className="mt-0.5 shrink-0 text-verified" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {(valid || revoked) && (
        <section aria-labelledby="example-heading" className="flex flex-col gap-2">
          <h2 id="example-heading" className="text-lg font-semibold">
            Try an example
          </h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {valid && (
              <li>
                <Link to={`/verify/${valid}`}>A valid credential</Link>
              </li>
            )}
            {revoked && (
              <li>
                <Link to={`/verify/${revoked}`}>A revoked credential</Link>
              </li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
}
