import {
  test as base,
  expect,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";

/**
 * A unique made-up client address, so each browser context has its own
 * rate-limit counters, as separate devices would. Only the local server
 * trusts this header; on Vercel it is overwritten.
 */
export function newClientContext(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({
    extraHTTPHeaders: { "x-real-ip": `e2e-${crypto.randomUUID()}` },
  });
}

/** Playwright's `test`, with each test's page acting as its own device. */
export const test = base.extend({
  context: async ({ browser }, provide) => {
    const context = await newClientContext(browser);
    await provide(context);
    await context.close();
  },
});

export { expect };

/** A username no earlier test has used (the emulators keep data per run). */
export function uniqueUsername(): string {
  return `s${Math.random().toString(36).slice(2, 10)}`;
}

/** The password every test parent uses. */
export const parentPassword = "correct-horse-42";

/** Opens the newest confirmation link the Auth emulator "sent". */
export async function openConfirmationLink(email: string): Promise<void> {
  const response = await fetch(
    "http://127.0.0.1:9099/emulator/v1/projects/demo-year8-learning/oobCodes",
  );
  const { oobCodes = [] } = (await response.json()) as {
    oobCodes?: { email: string; requestType: string; oobLink: string }[];
  };
  const link = oobCodes.findLast(
    (code) => code.email === email && code.requestType === "VERIFY_EMAIL",
  )?.oobLink;
  if (!link) throw new Error(`No confirmation email for ${email}`);
  const opened = await fetch(link);
  if (!opened.ok) throw new Error(`Confirmation link: ${opened.status}`);
}

/** Signs up a new parent; returns their email. */
export async function signUpParent(page: Page): Promise<string> {
  const email = `${uniqueUsername()}@example.test`;
  await page.goto("/parent/sign-in");
  await page.getByRole("button", { name: /create a parent account/i }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(parentPassword);
  await page.getByRole("checkbox", { name: /terms of use/ }).check();
  await page.getByRole("checkbox", { name: /parental responsib/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(/sent a link to/)).toBeVisible({
    timeout: 15_000,
  });
  await openConfirmationLink(email);
  await page.getByRole("button", { name: "I've opened the link" }).click();
  // Sign-up creates the account, registers the parent, sets role claims
  // and starts a session. The first ones after the server starts run
  // cold and have taken over 5 s in CI, so allow longer than the default.
  await expect(page).toHaveURL("/parent", { timeout: 15_000 });
  return email;
}

export async function newParentPage(browser: Browser): Promise<Page> {
  const page = await (await newClientContext(browser)).newPage();
  await signUpParent(page);
  return page;
}

export async function addStudent(
  page: Page,
  student: { username: string; displayName: string; pin: string },
): Promise<void> {
  await page.getByLabel("Username").fill(student.username);
  await page.getByLabel("Display name").fill(student.displayName);
  await page.getByLabel("PIN", { exact: true }).fill(student.pin);
  await page.getByRole("button", { name: "Add student" }).click();
}

export async function signInStudent(
  page: Page,
  username: string,
  pin: string,
): Promise<void> {
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("PIN", { exact: true }).fill(pin);
  const submit = page.getByRole("button", { name: "Sign in" });
  await submit.click();
}

/** The form's own message, not Next.js's route announcer. */
export function formAlert(page: Page) {
  return page.locator("p[role=alert]");
}

/**
 * Opens collapsed subject and topic groups in a progress or mastery list,
 * outermost first, by clicking their headings as a user would.
 */
export async function openGroups(region: Locator, ...titles: string[]) {
  for (const title of titles) {
    await region
      .locator("summary")
      .filter({
        has: region.page().getByRole("heading", { name: title, exact: true }),
      })
      .first()
      .click();
  }
}
