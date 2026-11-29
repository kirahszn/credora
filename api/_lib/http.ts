/** Small helpers for Web-standard Vercel functions: JSON responses, errors, routing. */

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });
}

function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) return json({ error: error.message }, error.status);
  console.error(error);
  return json({ error: "Something went wrong on our side. Please try again." }, 500);
}

const MAX_BODY_BYTES = 16 * 1024;

/** Reads a JSON object body, rejecting anything else. */
export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) throw new HttpError(415, "Send the request body as JSON.");
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) throw new HttpError(413, "The request body is too large.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new HttpError(400, "The request body isn't valid JSON.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new HttpError(400, "The request body must be a JSON object.");
  }
  return parsed as Record<string, unknown>;
}

/** Path segments after /api, e.g. /api/claims/abc/reject -> ["claims", "abc", "reject"]. */
export function apiPath(request: Request): string[] {
  const parts = new URL(request.url).pathname.split("/").filter(Boolean).map(decodeURIComponent);
  return parts[0] === "api" ? parts.slice(1) : parts;
}

type Handler = (request: Request) => Promise<Response>;

/** Builds a Vercel function from per-method handlers, with uniform JSON errors. */
export function route(handlers: Partial<Record<"GET" | "POST", Handler>>): { fetch: (request: Request) => Promise<Response> } {
  return {
    async fetch(request: Request): Promise<Response> {
      const handler = handlers[request.method as "GET" | "POST"];
      if (!handler) {
        return json({ error: `Method ${request.method} isn't allowed here.` }, 405, {
          allow: Object.keys(handlers).join(", "),
        });
      }
      try {
        return await handler(request);
      } catch (error) {
        return errorResponse(error);
      }
    },
  };
}
