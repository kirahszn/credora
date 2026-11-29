/** Helpers for showing errors that cross the QoreX page bridge (often plain objects, not Errors). */

/** Best human-readable message from any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string") {
    return (error as { message: string }).message;
  }
  return String(error);
}

function plain(value: unknown, depth = 0): unknown {
  if (value instanceof Error) {
    const out: Record<string, unknown> = { name: value.name, message: value.message };
    for (const key of Object.keys(value)) out[key] = depth < 3 ? plain((value as unknown as Record<string, unknown>)[key], depth + 1) : "…";
    return out;
  }
  if (value instanceof Uint8Array) return `Uint8Array(${value.length})`;
  if (Array.isArray(value)) return depth < 3 ? value.map((v) => plain(v, depth + 1)) : "[…]";
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value)) out[key] = depth < 3 ? plain(v, depth + 1) : "…";
    return out;
  }
  return value;
}

/**
 * Everything we can see on a thrown value: name, message, code, details, any other own
 * properties, and the first lines of the stack. JSON, for logs and a "technical details" box.
 */
export function describeError(error: unknown): string {
  if (error === null || typeof error !== "object") {
    return JSON.stringify({ type: typeof error, value: String(error) }, null, 2);
  }
  const source = error as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of ["name", "message", "code", "details", "data", "cause"]) {
    if (source[key] !== undefined) out[key] = plain(source[key]);
  }
  for (const key of Object.keys(source)) {
    if (!(key in out) && key !== "stack") out[key] = plain(source[key]);
  }
  out["constructorName"] = (error as object).constructor?.name ?? "Object";
  if (error instanceof Error && error.stack) out.stack = error.stack.split("\n").slice(0, 5).join("\n");
  try {
    return JSON.stringify(out, null, 2);
  } catch {
    return String(error);
  }
}
