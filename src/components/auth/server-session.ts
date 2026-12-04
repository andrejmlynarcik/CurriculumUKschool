import type { User } from "firebase/auth";

/** Error codes from /api/v1/auth/*, plus network failures. */
export class SessionRequestError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "SessionRequestError";
  }
}

async function postIdToken(path: string, idToken: string) {
  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
  } catch {
    throw new SessionRequestError("network");
  }
  if (response.ok) return;
  const body: unknown = await response.json().catch(() => null);
  const code =
    typeof body === "object" && body !== null && "error" in body
      ? String(body.error)
      : `http_${response.status}`;
  throw new SessionRequestError(code);
}

/**
 * Exchanges the Firebase sign-in for a server session cookie (ADR-007).
 * A new parent account is registered for the parent role first.
 */
export async function startParentSession(user: User) {
  try {
    await postIdToken("/api/v1/auth/session", await user.getIdToken());
  } catch (error) {
    if (!(error instanceof SessionRequestError) || error.code !== "no_role") {
      throw error;
    }
    await postIdToken("/api/v1/auth/parents", await user.getIdToken());
    // Refresh so the new token carries the role claim.
    await postIdToken("/api/v1/auth/session", await user.getIdToken(true));
  }
}

export async function endServerSession() {
  await fetch("/api/v1/auth/session", { method: "DELETE" }).catch(() => {
    // Signing out locally still happens; the cookie expires on its own.
  });
}
