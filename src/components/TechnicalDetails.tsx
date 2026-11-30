/** Collapsible raw error (JSON) under an error message, for debugging wallet and API failures. */
export function TechnicalDetails({ detail }: { detail: string | null }): JSX.Element | null {
  if (!detail) return null;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-secondary">Technical details</summary>
      <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-control border border-line bg-canvas p-3 font-mono text-sm">
        {detail}
      </pre>
    </details>
  );
}
