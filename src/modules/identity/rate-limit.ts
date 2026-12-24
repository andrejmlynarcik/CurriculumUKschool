/**
 * Per-client request limits for unauthenticated endpoints, on top of the
 * per-account PIN lockout (ADR-008). Fixed windows: simple, and enough to
 * stop one client from guessing PINs across many usernames.
 */
export interface RateLimitRule {
  /** Names the endpoint; part of the storage key. */
  bucket: string;
  limit: number;
  windowMs: number;
}

export const rateLimits = {
  studentSignIn: {
    bucket: "student-sign-in",
    limit: 30,
    windowMs: 15 * 60_000,
  },
  parentRegistration: {
    bucket: "parent-registration",
    limit: 20,
    windowMs: 60 * 60_000,
  },
  /** Taking the admin role, per client (ADR-027). */
  adminRegistration: {
    bucket: "admin-registration",
    limit: 10,
    windowMs: 60 * 60_000,
  },
  /** The admin's changes to families, per client (ADR-027). */
  adminChanges: {
    bucket: "admin-changes",
    limit: 60,
    windowMs: 60 * 60_000,
  },
  /** Adding, keeping and deleting students and new PINs, per client. */
  studentAccountChanges: {
    bucket: "student-account-changes",
    limit: 30,
    windowMs: 60 * 60_000,
  },
  /** Attempts to delete a parent account, per client. */
  parentDeletions: {
    bucket: "parent-deletions",
    limit: 10,
    windowMs: 60 * 60_000,
  },
  /** A parent downloading a student's data, per client. */
  studentDataExports: {
    bucket: "student-data-exports",
    limit: 10,
    windowMs: 60 * 60_000,
  },
  /** Adding, changing and removing exams, per client (ADR-017). */
  examChanges: {
    bucket: "exam-changes",
    limit: 60,
    windowMs: 60 * 60_000,
  },
  /** Starting timed assessments, per client (ADR-018). */
  assessmentStarts: {
    bucket: "assessment-starts",
    limit: 20,
    windowMs: 60 * 60_000,
  },
  /** Saving answers in timed assessments, per client (ADR-018). */
  assessmentAnswers: {
    bucket: "assessment-answers",
    limit: 300,
    windowMs: 60 * 60_000,
  },
  /** Practice answers, hints and worked solutions, per client. */
  practice: {
    bucket: "practice",
    limit: 600,
    windowMs: 60 * 60_000,
  },
  /** Turning the AI tutor on or off, per client (ADR-019). */
  aiTutorSettings: {
    bucket: "ai-tutor-settings",
    limit: 60,
    windowMs: 60 * 60_000,
  },
  /** "Why is my answer wrong?" requests, per client (ADR-019). */
  aiTutorRequests: {
    bucket: "ai-tutor-requests",
    limit: 60,
    windowMs: 60 * 60_000,
  },
} as const satisfies Record<string, RateLimitRule>;

export interface RateLimitWindow {
  windowStart: Date;
  count: number;
}

export type RateLimitDecision =
  | { allowed: true; next: RateLimitWindow }
  | { allowed: false; retryAfterMs: number };

/** Counts one request against the client's current window. */
export function decideRequest(
  current: RateLimitWindow | null,
  rule: RateLimitRule,
  now: Date,
): RateLimitDecision {
  const windowEnds = current
    ? current.windowStart.getTime() + rule.windowMs
    : 0;
  if (!current || now.getTime() >= windowEnds) {
    return { allowed: true, next: { windowStart: now, count: 1 } };
  }
  if (current.count >= rule.limit) {
    return { allowed: false, retryAfterMs: windowEnds - now.getTime() };
  }
  return {
    allowed: true,
    next: { windowStart: current.windowStart, count: current.count + 1 },
  };
}

export interface RateLimiter {
  /**
   * Counts a request from `clientKey` (an opaque, already-hashed client
   * identifier) and says whether it may go ahead.
   */
  consume(
    clientKey: string,
    rule: RateLimitRule,
    now: Date,
  ): Promise<{ allowed: true } | { allowed: false; retryAfterMs: number }>;
}

export class RateLimitedError extends Error {
  constructor(readonly retryAfterMs: number) {
    super("Too many requests from this client");
    this.name = "RateLimitedError";
  }
}

/** Throws RateLimitedError when the client is over the limit. */
export async function enforceRateLimit(
  limiter: RateLimiter,
  clientKey: string,
  rule: RateLimitRule,
  now: Date,
): Promise<void> {
  const result = await limiter.consume(clientKey, rule, now);
  if (!result.allowed) throw new RateLimitedError(result.retryAfterMs);
}

/** For unit tests and local tools. Not shared between server instances. */
export class InMemoryRateLimiter implements RateLimiter {
  private readonly windows = new Map<string, RateLimitWindow>();

  async consume(clientKey: string, rule: RateLimitRule, now: Date) {
    const key = `${rule.bucket}:${clientKey}`;
    const decision = decideRequest(this.windows.get(key) ?? null, rule, now);
    if (!decision.allowed) {
      return { allowed: false as const, retryAfterMs: decision.retryAfterMs };
    }
    this.windows.set(key, decision.next);
    return { allowed: true as const };
  }
}
