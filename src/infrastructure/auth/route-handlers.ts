import "server-only";
import { createHash, createHmac } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { UsernameTakenError } from "@/modules/identity/errors";
import {
  ensureFamily,
  type FamilyRepository,
} from "@/modules/identity/families";
import {
  AuthError,
  registerAdmin,
  registerParent,
  startSession,
  type ParentSignUpPolicy,
  type AuthErrorCode,
  type AuthGateway,
  type SessionUser,
} from "@/modules/identity/session";
import {
  agreementProblem,
  currentTerms,
  type TermsAcceptanceRepository,
} from "@/modules/identity/terms";
import {
  RateLimitedError,
  enforceRateLimit,
  rateLimits,
  type RateLimitRule,
  type RateLimiter,
} from "@/modules/identity/rate-limit";
import {
  StudentAccountError,
  type StudentAccountErrorCode,
} from "@/modules/identity/student-accounts";

/** HttpOnly session cookie (ADR-007). */
export const sessionCookieName = "__session";

/** Per-client limits for unauthenticated endpoints. */
export interface RateLimitOptions {
  rateLimiter: () => RateLimiter;
  /** Keys stored client identifiers with an HMAC instead of a plain hash. */
  clientKeySecret?: string;
}

export interface SessionRouteOptions extends RateLimitOptions {
  gateway: () => AuthGateway | null;
  parentSignUp: () => ParentSignUpPolicy;
  /** The one address that may be the admin (ADR-027); none if unset. */
  adminEmail?: string;
  terms: () => TermsAcceptanceRepository;
  families: () => FamilyRepository;
  secureCookies: boolean;
  now?: () => Date;
}

/**
 * The client's IP address as an opaque key: never stored in the clear.
 * Vercel sets x-real-ip and x-forwarded-for itself, so clients cannot
 * forge them there (the app is only hosted on Vercel; docs/ENVIRONMENTS.md).
 */
export function clientKey(request: NextRequest, secret?: string): string {
  const ip =
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const digest = secret
    ? createHmac("sha256", secret).update(`rate-limit:${ip}`)
    : createHash("sha256").update(`rate-limit:${ip}`);
  return digest.digest("hex").slice(0, 32);
}

export function limitClient(
  request: NextRequest,
  options: RateLimitOptions & { now?: () => Date },
  rule: RateLimitRule,
): Promise<void> {
  return enforceRateLimit(
    options.rateLimiter(),
    clientKey(request, options.clientKeySecret),
    rule,
    options.now?.() ?? new Date(),
  );
}

function retryAfterSeconds(ms: number) {
  return String(Math.max(1, Math.ceil(ms / 1000)));
}

const statusFor: Record<AuthErrorCode, number> = {
  invalid_token: 401,
  stale_sign_in: 401,
  no_role: 403,
  role_conflict: 403,
  provider_not_allowed: 403,
  not_invited: 403,
  not_admin: 403,
  email_not_verified: 403,
};

const studentStatusFor: Record<StudentAccountErrorCode, number> = {
  invalid_input: 400,
  invalid_credentials: 401,
  forbidden: 403,
  not_found: 404,
  locked: 429,
};

export function error(status: number, code: string, extra: object = {}) {
  return NextResponse.json({ error: code, ...extra }, { status });
}

/** Maps domain errors to HTTP responses; never echoes request data. */
function errorResponse(caught: unknown, now: Date): NextResponse | null {
  if (caught instanceof AuthError) {
    return error(statusFor[caught.code], caught.code);
  }
  if (caught instanceof RateLimitedError) {
    const response = error(429, "rate_limited");
    response.headers.set("retry-after", retryAfterSeconds(caught.retryAfterMs));
    return response;
  }
  if (caught instanceof UsernameTakenError) {
    return error(409, "username_taken");
  }
  if (caught instanceof StudentAccountError) {
    const { fields, lockedUntil } = caught.details;
    const response = error(studentStatusFor[caught.code], caught.code, {
      ...(fields ? { fields } : {}),
    });
    if (lockedUntil) {
      response.headers.set(
        "retry-after",
        retryAfterSeconds(lockedUntil.getTime() - now.getTime()),
      );
    }
    return response;
  }
  return null;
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

export async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return (await request.json()) as unknown;
  } catch {
    return undefined;
  }
}

async function readFields(
  request: NextRequest,
): Promise<Record<string, unknown>> {
  const body = await readJson(request);
  return typeof body === "object" && body !== null
    ? (body as Record<string, unknown>)
    : {};
}

/** The verified user behind the request's session cookie, if any. */
export async function sessionUserFrom(
  request: NextRequest,
  gateway: AuthGateway,
): Promise<SessionUser | null> {
  const cookie = request.cookies.get(sessionCookieName)?.value;
  return cookie ? gateway.verifySessionCookie(cookie) : null;
}

/**
 * Runs a cookie-authenticated endpoint: cross-site check, auth
 * availability, and mapping of domain errors to responses.
 */
export async function guarded(
  request: NextRequest,
  options: Pick<SessionRouteOptions, "gateway" | "now">,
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
    const response = errorResponse(caught, options.now?.() ?? new Date());
    if (response) return response;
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
  /** Only after agreementProblem found none. */
  const recordTerms = (parentUid: string) =>
    options.terms().record(parentUid, {
      version: currentTerms.version,
      acceptedAt: options.now?.() ?? new Date(),
      parentalResponsibility: true,
    });

  return {
    /** POST /api/v1/auth/session — { idToken } → session cookie. */
    createSession: (request: NextRequest) =>
      guarded(request, options, true, async (gateway) => {
        const { idToken } = await readFields(request);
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
    /**
     * GET /api/v1/auth/session — who is signed in, for the header. Only
     * the role, never the uid; not cached anywhere.
     */
    getSession: async (request: NextRequest) => {
      const gateway = options.gateway();
      const cookie = request.cookies.get(sessionCookieName)?.value;
      // Display only: skip the revocation lookup (a Firebase round trip).
      // Every page and API still checks revocation before serving data.
      const user =
        gateway && cookie
          ? await gateway.verifySessionCookie(cookie, { checkRevoked: false })
          : null;
      return NextResponse.json(
        { user: user ? { role: user.role } : null },
        { headers: { "cache-control": "private, no-store" } },
      );
    },

    deleteSession: (request: NextRequest) =>
      guarded(request, options, false, async (gateway) => {
        const user = await sessionUserFrom(request, gateway);
        if (user) await gateway.revokeSessions(user.uid);
        const response = new NextResponse(null, { status: 204 });
        response.cookies.set(sessionCookieName, "", {
          ...cookieOptions,
          maxAge: 0,
        });
        return response;
      }),

    /**
     * POST /api/v1/auth/parents — { idToken, termsVersion,
     * parentalResponsibility } → parent role. Refused unless the parent
     * agreed to the current terms of use, confirmed that they have
     * parental responsibility (ADR-026) and confirmed their email
     * address. The agreement is recorded with the server's time.
     */
    registerParent: (request: NextRequest) =>
      guarded(request, options, true, async (gateway) => {
        await limitClient(request, options, rateLimits.parentRegistration);
        const { idToken, ...agreement } = await readFields(request);
        const problem = agreementProblem(agreement);
        if (problem) return error(400, problem);
        const user = await registerParent(
          gateway,
          idToken,
          options.parentSignUp(),
          options.adminEmail,
        );
        // If this fails, the dashboard asks the parent to agree again.
        await recordTerms(user.uid);
        // Shows them to the admin (ADR-027). If this fails, their first
        // dashboard visit does it.
        await ensureFamily(user.uid, { families: options.families(), gateway });
        return NextResponse.json({ user });
      }),

    /**
     * POST /api/v1/auth/admin — { idToken } → admin role, only for the
     * configured admin address once it is confirmed (ADR-027).
     */
    registerAdmin: (request: NextRequest) =>
      guarded(request, options, true, async (gateway) => {
        await limitClient(request, options, rateLimits.adminRegistration);
        const { idToken } = await readFields(request);
        const user = await registerAdmin(gateway, idToken, options.adminEmail);
        return NextResponse.json({ user });
      }),

    /**
     * POST /api/v1/parent/terms — { termsVersion, parentalResponsibility }.
     * A signed-in parent agrees to the current terms of use after they
     * changed, or confirms parental responsibility for the first time.
     */
    acceptTerms: (request: NextRequest) =>
      guarded(request, options, true, async (gateway) => {
        const user = await sessionUserFrom(request, gateway);
        if (!user) return error(401, "signed_out");
        if (user.role !== "parent") return error(403, "forbidden");
        const problem = agreementProblem(await readFields(request));
        if (problem) return error(400, problem);
        await recordTerms(user.uid);
        return new NextResponse(null, { status: 204 });
      }),
  };
}
