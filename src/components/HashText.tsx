/** A real hash, address or tx ID: monospace and allowed to wrap anywhere. */
export function HashText({ value, className = "" }: { value: string; className?: string }): JSX.Element {
  return <span className={`font-mono break-all ${className}`}>{value}</span>;
}
