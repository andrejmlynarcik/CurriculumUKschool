import "server-only";
import { NextResponse, type NextRequest } from "next/server";

import {
  AuthError,
  registerParent,
  startSession,
  type AuthErrorCode,
  type AuthGateway,
} from "@/modules/identity/session";

/** HttpOnly session cookie (ADR-007). */
export const sessionCookieName = "__session";

export interface SessionRouteOptions {
  gateway: () => AuthGateway | null;
  secureCookies: boolean;
  now?: () => Date;
}

const statusFor: Record<AuthErrorCode, number> = {
  invalid_token: 401,
  stale_sign_in: 401,
  no_role: 403,
  role_conflict: 403,
  provider_not_allowed: 403,
};

function error(status: number, code: string) {
  return NextResponse.json({ error: code }, { status });
}

/**
 * Cross-site request protection for cookie-authenticated endpoints:
 * the Origin must match this site, and bodies must be JSON (which a
 * cross-site form cannot send without a CORS preflight).
 */
export function isSameOriginJson(request: NextRequest, needsBody: boolean) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.origin) return false;
  if (!needsBody) return true;
  const type = request.headers.get("content-type") ?? "";
  return type.split(";")[0]?.trim().toLowerCase() === "application/json";
}

async function readIdToken(request: NextRequest): Promise<unknown> {
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null && "idToken" in body
      ? body.idToken
      : undefined;
  } catch {
    return undefined;
  }
}

async function guarded(
  request: NextRequest,
  options: SessionRouteOptions,
  needsBody: boolean,
  handle: (gateway: AuthGateway) => Promise<NextResponse>,
) {
  if (!isSameOriginJson(request, needsBody)) {
    return error(403, "cross_site_request");
  }
  const gateway = options.gateway();
  if (!gateway) return error(503, "auth_unavailable");
  try {
    return await handle(gateway);
  } catch (caught) {
    if (caught instanceof AuthError) {
      return error(statusFor[caught.code], caught.code);
    }
    throw caught;
  }
}

/** Route handlers for /api/v1/auth/*. Errors never echo tokens. */
export function createSessionRoutes(options: SessionRouteOptions) {
  const cookieOptions = {
    httpOnly: true,
    secure: options.secureCookies,
    sameSite: "strict" as const,
    path: "/",
  };

  return {
    /** POST /api/v1/auth/session — { idToken } → session cookie. */
    createSession: (request: NextRequest) =>
      guarded(request, options, true, async (gateway) => {
        const idToken = await readIdToken(request);
        const session = await startSession(
          gateway,
          idToken,
          options.now?.() ?? new Date(),
        );
        const response = NextResponse.json({ user: session.user });
        response.cookies.set(sessionCookieName, session.cookie, {
          ...cookieOptions,
          maxAge: session.maxAgeSeconds,
        });
        return response;
      }),

    /** DELETE /api/v1/auth/session — sign out on every device. */
    deleteSession: (request: NextRequest) =>
      guarded(request, options, false, async (gateway) => {
        const cookie = request.cookies.get(sessionCookieName)?.value;
        const user = cookie ? await gateway.verifySessionCookie(cookie) : null;
        if (user) await gateway.revokeSessions(user.uid);
        const response = new NextResponse(null, { status: 204 });
        response.cookies.set(sessionCookieName, "", {
          ...cookieOptions,
          maxAge: 0,
        });
        return response;
      }),

    /** POST /api/v1/auth/parents — { idToken } → parent role. */
    registerParent: (request: NextRequest) =>
      guarded(request, options, true, async (gateway) => {
        const user = await registerParent(gateway, await readIdToken(request));
        return NextResponse.json({ user });
      }),
  };
}
