import type { User } from "firebase/auth";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SessionRequestError, startParentSession } from "./server-session";

function fakeUser() {
  const getIdToken = vi.fn(async (forceRefresh?: boolean) =>
    forceRefresh ? "fresh-token" : "token",
  );
  return { user: { getIdToken } as unknown as User, getIdToken };
}

function respond(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

describe("startParentSession", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts a session for an existing parent", async () => {
    const fetchMock = vi.fn(async () => respond(200, { user: {} }));
    vi.stubGlobal("fetch", fetchMock);

    await startParentSession(fakeUser().user);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/auth/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken: "token" }),
    });
  });

  it("registers a new parent, refreshes the token and retries", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(respond(403, { error: "no_role" }))
      .mockResolvedValueOnce(respond(200, { user: {} }))
      .mockResolvedValueOnce(respond(200, { user: {} }));
    vi.stubGlobal("fetch", fetchMock);
    const { user, getIdToken } = fakeUser();

    await startParentSession(user);

    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([
      "/api/v1/auth/session",
      "/api/v1/auth/parents",
      "/api/v1/auth/session",
    ]);
    expect(getIdToken).toHaveBeenLastCalledWith(true);
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({
      body: JSON.stringify({ idToken: "fresh-token" }),
    });
  });

  it("registers a brand-new account before starting its session", async () => {
    const fetchMock = vi.fn<(path: string) => Promise<Response>>(async () =>
      respond(200, { user: {} }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { user, getIdToken } = fakeUser();

    await startParentSession(user, true);

    expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([
      "/api/v1/auth/parents",
      "/api/v1/auth/session",
    ]);
    expect(getIdToken).toHaveBeenLastCalledWith(true);
  });

  it("reports other errors by code without retrying", async () => {
    const fetchMock = vi.fn(async () =>
      respond(403, { error: "role_conflict" }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const attempt = startParentSession(fakeUser().user);

    await expect(attempt).rejects.toBeInstanceOf(SessionRequestError);
    await expect(attempt).rejects.toMatchObject({ code: "role_conflict" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports network failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("offline");
      }),
    );

    await expect(startParentSession(fakeUser().user)).rejects.toMatchObject({
      code: "network",
    });
  });
});
