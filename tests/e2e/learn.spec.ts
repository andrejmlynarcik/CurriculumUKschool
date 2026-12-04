import {
  addStudent,
  expect,
  newParentPage,
  signInStudent,
  test,
  uniqueUsername,
} from "./helpers";

test("a student finds the algebra lessons from their dashboard", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Robin", pin: "2749" });
  await expect(parent.getByText("Robin can now sign in.")).toBeVisible();

  await page.goto("/student/sign-in");
  await signInStudent(page, username, "2749");
  await expect(page).toHaveURL("/student");

  await page.getByRole("link", { name: "Learn", exact: true }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Choose a subject" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Mathematics" }).click();
  await expect(page).toHaveURL("/student/learn/mathematics");
  await page.getByRole("link", { name: /Algebra/ }).click();
  await expect(page).toHaveURL("/student/learn/mathematics/algebra");

  const lessons = page
    .getByRole("list", { name: "Lessons" })
    .getByRole("listitem");
  await expect(lessons).toHaveCount(6);
  await expect(lessons.first()).toContainText("Lesson 1:");
  // Content is still waiting for review, and says so.
  await expect(lessons.first()).toContainText("Draft: not reviewed yet");

  // Breadcrumbs lead back.
  await page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("link", { name: "Mathematics" })
    .click();
  await expect(page).toHaveURL("/student/learn/mathematics");
});

test("learning pages are for signed-in students only", async ({ page }) => {
  await page.goto("/student/learn/mathematics/algebra");
  await expect(page).toHaveURL("/student/sign-in");
});

test("unknown subjects and topics are not found", async ({ browser, page }) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Sky", pin: "2749" });
  await expect(parent.getByText("Sky can now sign in.")).toBeVisible();
  await page.goto("/student/sign-in");
  await signInStudent(page, username, "2749");
  await expect(page).toHaveURL("/student");

  for (const path of [
    "/student/learn/history",
    "/student/learn/mathematics/geometry",
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible();
  }
});
