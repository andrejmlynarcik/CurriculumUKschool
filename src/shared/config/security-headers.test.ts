import { describe, expect, it } from "vitest";

import { contentSecurityPolicy, securityHeaders } from "./security-headers";

const deployed = { development: false, useEmulators: false };

describe("security headers", () => {
  it("lets a deployment contact only itself and Firebase sign-in", () => {
    const policy = contentSecurityPolicy(deployed);

    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain(
      "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com;",
    );
    expect(policy).toContain("script-src 'self' 'unsafe-inline';");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toMatch(/unsafe-eval|127\.0\.0\.1|ws:|\*/);
  });

  it("adds the emulator and development needs only when asked", () => {
    expect(
      contentSecurityPolicy({ development: false, useEmulators: true }),
    ).toContain("http://127.0.0.1:9099");
    expect(
      contentSecurityPolicy({ development: true, useEmulators: false }),
    ).toContain("'unsafe-eval'");
  });

  it("sends each header once", () => {
    const keys = securityHeaders(deployed).map(({ key }) => key);

    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("X-Content-Type-Options");
    expect(keys).toContain("Permissions-Policy");
  });
});
