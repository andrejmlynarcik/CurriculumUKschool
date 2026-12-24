/**
 * Server errors in Vercel's logs (ADR-024): the kind of error and the
 * page, never the message. A message can hold an ID, a name or an answer,
 * for example in the path of a database record.
 */
export interface SafeError {
  type: string;
  code?: string;
  /** Next.js's reference, also shown to the visitor on the error page. */
  reference?: string;
}

/** Short identifiers only, so nothing readable can slip through. */
function identifier(value: unknown): string | undefined {
  const text = typeof value === "number" ? String(value) : value;
  return typeof text === "string" && /^[\w./@-]{1,64}$/.test(text)
    ? text
    : undefined;
}

export function safeError(error: unknown): SafeError {
  if (!(error instanceof Error)) return { type: "NotAnError" };
  const { code, digest } = error as { code?: unknown; digest?: unknown };
  const safeCode = identifier(code);
  const reference = identifier(digest);
  return {
    type: identifier(error.name) ?? "Error",
    ...(safeCode && { code: safeCode }),
    ...(reference && { reference }),
  };
}

/** One log line for a failed request. `route` is the pattern, never the URL. */
export function serverErrorEntry(
  error: unknown,
  route: string,
  method: string,
): string {
  return JSON.stringify({
    event: "server_error",
    page: route,
    method,
    ...safeError(error),
  });
}

/**
 * Next.js also prints every failed request's whole error. This cuts any
 * error or object given to console.error down to its safe details.
 */
export function redactConsoleErrors(target: Pick<Console, "error">): void {
  const print = target.error.bind(target);
  target.error = (...values: unknown[]) => {
    const hasDetails = values.some((value) => typeof value === "object");
    if (!hasDetails) return print(...values);
    // Text beside an error may repeat its message, so it goes too.
    const error = values.find((value) => value instanceof Error);
    print(JSON.stringify({ event: "error", ...safeError(error) }));
  };
}
