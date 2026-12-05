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
