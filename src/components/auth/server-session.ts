import type { User } from "firebase/auth";

/** Error codes from /api/v1/auth/*, plus network failures. */
export class SessionRequestError extends Error {
  constructor(
    readonly code: string,
    readonly fields?: Record<string, string>,
    readonly retryAfterSeconds?: number,
    /** A message written by our server for people, if it sent one. */
    readonly serverMessage?: string,
  ) {
    super(code);
    this.name = "SessionRequestError";
  }
}

/** Sends JSON to one of our APIs; throws SessionRequestError on failure. */
export async function sendJson(
  path: string,
  body: unknown,
  method = "POST",
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new SessionRequestError("network");
  }
  const data: unknown =
    response.status === 204 ? null : await response.json().catch(() => null);
  if (response.ok) return data;
  const record =
    typeof data === "object" && data !== null
      ? (data as Record<string, unknown>)
      : {};
  throw new SessionRequestError(
    typeof record.error === "string" ? record.error : `http_${response.status}`,
    record.fields as Record<string, string> | undefined,
    Number(response.headers.get("retry-after")) || undefined,
    typeof record.message === "string" ? record.message : undefined,
  );
}

async function postIdToken(
  path: string,
  idToken: string,
  extra: { termsVersion?: string } = {},
) {
  await sendJson(path, { idToken, ...extra });
}

/**
 * Exchanges the Firebase sign-in for a server session cookie (ADR-007).
 * New accounts are registered for the parent role first; an existing
 * account without a role (sign-up interrupted earlier) is registered on
 * its first sign-in. Registering needs `termsVersion`, the terms of use
 * the parent ticked; without it the server answers `terms_required`.
 */
export async function startParentSession(
  user: User,
  isNewAccount = false,
  termsVersion?: string,
) {
  if (isNewAccount) {
    await registerAndStart(user, termsVersion);
    return;
  }
  try {
    await postIdToken("/api/v1/auth/session", await user.getIdToken());
  } catch (error) {
    if (!(error instanceof SessionRequestError) || error.code !== "no_role") {
      throw error;
    }
    await registerAndStart(user, termsVersion);
  }
}

async function registerAndStart(user: User, termsVersion?: string) {
  await postIdToken("/api/v1/auth/parents", await user.getIdToken(), {
    termsVersion,
  });
  // Refresh so the new token carries the role claim.
  await postIdToken("/api/v1/auth/session", await user.getIdToken(true));
}

/** Exchanges a server-issued custom token for a student session. */
export async function startStudentSession(user: User) {
  await postIdToken("/api/v1/auth/session", await user.getIdToken());
}

export async function endServerSession() {
  await fetch("/api/v1/auth/session", { method: "DELETE" }).catch(() => {
    // Signing out locally still happens; the cookie expires on its own.
  });
}
