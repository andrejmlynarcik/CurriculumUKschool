import {
  addStudent,
  expect,
  newClientContext,
  openConfirmationLink,
  parentPassword,
  signUpParent,
  test,
  uniqueUsername,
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
  // Signed up without an invitation: the account waits for a check.
  const parent = await (await newClientContext(browser)).newPage();
  const parentEmail = await signUpParent(parent, { invited: false });
  await expect(
    parent.getByRole("heading", { name: "We're checking your account" }),
  ).toBeVisible();
  await expect(parent.getByLabel("Username")).toHaveCount(0);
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

  // Record a check: the family moves on, and the parent can add a child.
  const family = page.getByRole("listitem").filter({ hasText: parentEmail });
  await expect(family).toContainText("can't add a child until");
  await family.getByRole("button", { name: "Record my check" }).click();
  await expect(family.getByRole("alert")).toHaveText("Say how you know them.");
  await family.getByLabel("How do you know them?").fill("Neighbour");
  await family.getByRole("checkbox").check();
  await family.getByRole("button", { name: "Record my check" }).click();
  await expect(family).toContainText("How you know them: Neighbour");
  await parent.goto("/parent");
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Ira", pin: "5291" });
  await expect(parent.getByRole("link", { name: /^Ira\b/ })).toBeVisible();
  await page.reload();
  await expect(family).toBeVisible();
  await expect(page.getByText("Ira")).toHaveCount(0);
  await expect(page.getByText(username)).toHaveCount(0);

  // Invite a family, then change our mind.
  const invited = `${uniqueUsername()}@example.test`;
  await page.getByLabel("Parent's email").fill(invited);
  const form = page.locator("form").filter({ hasText: "Parent's email" });
  await form.getByLabel("How do you know them?").fill("School friend");
  await form.getByRole("checkbox").check();
  await form.getByRole("button", { name: "Invite" }).click();
  const invitation = page.getByRole("listitem").filter({ hasText: invited });
  await expect(
    invitation.getByRole("button", { name: "Write the invitation email" }),
  ).toBeVisible();
  await invitation.getByRole("button", { name: "Withdraw invitation" }).click();
  await invitation.getByRole("button", { name: "Yes, withdraw" }).click();
  await expect(invitation).toHaveCount(0);

  // Decline a family that signed up: their account is deleted.
  const stranger = await (await newClientContext(browser)).newPage();
  const strangerEmail = await signUpParent(stranger, { invited: false });
  await page.reload();
  const waiting = page.getByRole("listitem").filter({ hasText: strangerEmail });
  await waiting.getByRole("button", { name: "Decline" }).click();
  await waiting
    .getByRole("button", { name: "Yes, delete the account" })
    .click();
  await expect(waiting).toHaveCount(0);
  await stranger.goto("/parent");
  await expect(stranger).toHaveURL("/parent/sign-in");

  // The admin is not a parent.
  await page.goto("/parent");
  await expect(page).toHaveURL("/parent/sign-in");
});
