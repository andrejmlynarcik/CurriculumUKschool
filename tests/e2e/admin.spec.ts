import {
  expect,
  newParentPage,
  openConfirmationLink,
  parentPassword,
  test,
} from "./helpers";

const emulator = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1";

// One admin address, so desktop and mobile would share the account: once
// is enough, and the page is tested on both by the parent's half.
test("only the admin account opens the admin page (ADR-027)", async ({
  browser,
  page,
}, testInfo) => {
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/sign-in");
  const parent = await newParentPage(browser);
  await parent.goto("/admin");
  await expect(parent).toHaveURL("/admin/sign-in");
  if (testInfo.project.name !== "chromium") return;

  // On a real project the owner creates this in the Firebase console.
  const email = "admin@example.test";
  await fetch(`${emulator}/accounts:signUp?key=fake-api-key`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: parentPassword }),
  });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(parentPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page
    .getByRole("button", { name: "Send the email" })
    .click({ timeout: 15_000 });
  const opened = page.getByRole("button", { name: "I've opened the link" });
  await expect(opened).toBeVisible();
  await openConfirmationLink(email);
  await opened.click();
  await expect(page).toHaveURL("/admin", { timeout: 15_000 });
  await expect(page.getByText(/signed in as the admin\./)).toBeVisible();

  // The admin is not a parent.
  await page.goto("/parent");
  await expect(page).toHaveURL("/parent/sign-in");
});
