import { expect, newParentPage, test } from "./helpers";

test("pages work under the security policy and contact no other site", async ({
  browser,
  baseURL,
}) => {
  const blocked: string[] = [];
  const contacted = new Set<string>();
  const parent = await newParentPage(browser);
  parent.on("console", (message) => {
    if (/content security policy/i.test(message.text())) {
      blocked.push(message.text());
    }
  });
  parent.on("request", (request) => {
    const { origin, protocol } = new URL(request.url());
    if (protocol.startsWith("http")) contacted.add(origin);
  });

  for (const path of [
    "/",
    "/parent",
    "/privacy",
    "/terms",
    "/parent/sign-in",
  ]) {
    const response = await parent.goto(path);
    const headers = response?.headers() ?? {};
    expect(headers["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(headers["x-content-type-options"]).toBe("nosniff");
  }

  expect(blocked).toEqual([]);
  // The Auth emulator stands in for Firebase sign-in.
  const allowed = [new URL(baseURL ?? "").origin, "http://127.0.0.1:9099"];
  expect([...contacted].filter((origin) => !allowed.includes(origin))).toEqual(
    [],
  );
});

test("signing in loads no scripts from other sites", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (/content security policy/i.test(message.text())) {
      problems.push(message.text());
    }
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      url.protocol.startsWith("http") &&
      !["localhost", "127.0.0.1"].includes(url.hostname)
    ) {
      problems.push(url.origin);
    }
  });

  await page.goto("/parent/sign-in");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password", { exact: true }).fill("not-a-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText("That email and password don't match."),
  ).toBeVisible();

  expect(problems).toEqual([]);
});
