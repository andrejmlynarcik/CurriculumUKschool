import {
  addStudent,
  expect,
  formAlert,
  newParentPage,
  signInStudent,
  test,
  uniqueUsername,
} from "./helpers";

test("a parent adds a student, who signs in to their dashboard", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  await expect(parent.getByText("No students yet")).toBeVisible();

  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Alex", pin: "1234" });
  await expect(parent.getByText("PIN is too easy to guess")).toBeVisible();

  await parent.getByLabel("PIN", { exact: true }).fill("2749");
  await parent.getByRole("button", { name: "Add student" }).click();
  await expect(parent.getByText("Alex can now sign in.")).toBeVisible();
  await expect(parent.getByRole("link", { name: "Alex" })).toBeVisible();

  await page.goto("/student");
  await expect(page).toHaveURL("/student/sign-in");

  // Usernames are not case-sensitive.
  await signInStudent(page, username.toUpperCase(), "2749");
  await expect(page).toHaveURL("/student");
  await expect(page.getByText("Hi, Alex!")).toBeVisible();
  await expect(page.getByRole("banner")).toContainText(
    "Signed in as a student",
  );

  const session = (await page.context().cookies()).find(
    (cookie) => cookie.name === "__session",
  );
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe("Strict");
  const hoursLeft = ((session?.expires ?? 0) - Date.now() / 1000) / 3600;
  expect(hoursLeft).toBeGreaterThan(11.9);
  expect(hoursLeft).toBeLessThanOrEqual(12);

  await page.getByRole("button", { name: "Sign out" }).click();
  // Wait for sign-out to finish before checking the session is gone.
  await expect(page).toHaveURL("/student/sign-in");
  await page.goto("/student");
  await expect(page).toHaveURL("/student/sign-in");
  await expect(page.getByRole("banner")).toContainText("Not signed in");
});

test("repeated wrong PINs lock sign-in until a parent resets the PIN", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Sam", pin: "2749" });
  await expect(parent.getByText("Sam can now sign in.")).toBeVisible();

  await page.goto("/student/sign-in");
  for (let attempt = 1; attempt <= 5; attempt++) {
    await signInStudent(page, username, "9999");
    await expect(formAlert(page)).toHaveText(/username and PIN don't match/);
  }
  await signInStudent(page, username, "2749");
  await expect(formAlert(page)).toHaveText(/Too many tries/);

  await parent.getByRole("link", { name: "Sam" }).click();
  await parent.getByLabel("New PIN for Sam").fill("5081");
  await parent.getByRole("button", { name: "Reset PIN" }).click();
  await expect(parent.getByText("New PIN set.")).toBeVisible();

  await signInStudent(page, username, "5081");
  await expect(page).toHaveURL("/student");
});

test("a parent deletes a student's account and data", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Kim", pin: "2749" });
  await expect(parent.getByText("Kim can now sign in.")).toBeVisible();

  // Kim signs in and leaves some practice evidence.
  await page.goto("/student/sign-in");
  await signInStudent(page, username, "2749");
  await expect(page).toHaveURL("/student");
  const answered = await page.request.post(
    "/api/v1/practice/questions/ALG-004-Q001/attempts",
    {
      headers: { origin: new URL(page.url()).origin },
      data: {
        response: { type: "text", text: "x = 6" },
      },
    },
  );
  expect(answered.status()).toBe(200);

  await parent.reload();
  await parent.getByRole("link", { name: /^Kim\b/ }).click();
  const confirm = parent.getByLabel(/Type the username/);
  const remove = parent.getByRole("button", { name: "Delete account" });

  // A wrong username deletes nothing.
  await confirm.fill("kim");
  await remove.click();
  await expect(formAlert(parent)).toHaveText(/Nothing was deleted/);

  await confirm.fill(username);
  await remove.click();
  await expect(parent).toHaveURL("/parent");
  await expect(parent.getByText("No students yet.")).toBeVisible();

  // Kim's open session and sign-in no longer work.
  await page.goto("/student");
  await expect(page).toHaveURL("/student/sign-in");
  await signInStudent(page, username, "2749");
  await expect(formAlert(page)).toHaveText(/username and PIN don't match/);
});

test("a parent can show their password and get a reset link", async ({
  browser,
  page,
}) => {
  const email = `${uniqueUsername()}@example.test`;
  await page.goto("/parent/sign-in");
  await page.getByRole("button", { name: /create a parent account/i }).click();
  await page.getByLabel("Email").fill(email);
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("correct-horse-42");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/parent", { timeout: 15_000 });

  // Signed out, on another device: ask for a reset link.
  const other = await browser.newPage();
  await other.goto("/parent/sign-in");
  await other.getByRole("button", { name: "Forgot your password?" }).click();
  await other.getByLabel("Email").fill(email);
  await other.getByRole("button", { name: "Send reset link" }).click();
  await expect(other.getByRole("status")).toContainText(
    "If a parent account uses that email, we've sent it a link",
  );

  // The Auth emulator received a password reset email for that address.
  const codes = await fetch(
    "http://127.0.0.1:9099/emulator/v1/projects/demo-year8-learning/oobCodes",
  ).then(
    (response) =>
      response.json() as Promise<{
        oobCodes: { email: string; requestType: string }[];
      }>,
  );
  expect(codes.oobCodes).toContainEqual(
    expect.objectContaining({ email, requestType: "PASSWORD_RESET" }),
  );

  // An unknown address gets the same answer, so it reveals nothing.
  await other.getByLabel("Email").fill(`${uniqueUsername()}@example.test`);
  await other.getByRole("button", { name: "Send reset link" }).click();
  await expect(other.getByRole("status")).toContainText(
    "If a parent account uses that email",
  );
  await expect(formAlert(other)).toHaveCount(0);
  await other.close();
});
