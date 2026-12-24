/**
 * Security headers sent with every response (docs/ENVIRONMENTS.md
 * section 13).
 *
 * Inline scripts stay allowed: Next.js puts them in the prerendered part
 * of each page, where a per-request nonce cannot reach (the Next.js guide
 * says nonces do not work with partial prerendering). The policy still
 * stops scripts from other sites, data being sent to other sites, and the
 * app being shown inside another page.
 */

/** The only other sites the browser contacts: Firebase sign-in. */
const firebaseAuthOrigins = [
  "https://identitytoolkit.googleapis.com",
  "https://securetoken.googleapis.com",
];

/** The local Auth emulator (public-config.ts); never in a deployment. */
const authEmulatorOrigin = "http://127.0.0.1:9099";

export interface SecurityHeaderOptions {
  /** `next dev`: React needs eval, and hot reload needs a web socket. */
  development: boolean;
  useEmulators: boolean;
}

export function contentSecurityPolicy({
  development,
  useEmulators,
}: SecurityHeaderOptions): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(development ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      ...firebaseAuthOrigins,
      ...(useEmulators ? [authEmulatorOrigin] : []),
      ...(development ? ["ws:"] : []),
    ],
    "frame-src": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

export function securityHeaders(options: SecurityHeaderOptions) {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    // For older browsers that ignore frame-ancestors.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
  ];
}
