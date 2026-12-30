import {
  addStudent,
  expect,
  newParentPage,
  openGroups,
  signInStudent,
  test,
  uniqueUsername,
} from "./helpers";

test("a student revises a topic from exam readiness (ADR-016, M7 step 2)", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Sam", pin: "5162" });
  await expect(parent.getByText("Sam can now sign in.")).toBeVisible();
  await page.goto("/student/sign-in");
  await signInStudent(page, username, "5162");
  await expect(page).toHaveURL("/student");

  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Progress" })
    .click();
  const readiness = page.getByRole("region", { name: "Ready for tests?" });
  await openGroups(readiness, "Ready for tests?", "Mathematics");
  await readiness
    .getByRole("link", { name: "Revise Algebra: Solving Linear Equations" })
    .click();
  await expect(page).toHaveURL("/student/learn/mathematics/algebra/revise");
  await expect(
    page.getByRole("heading", {
      name: "Revise: Algebra: Solving Linear Equations",
    }),
  ).toBeVisible();

  // Nothing practised yet: the set starts with the first objectives to
  // work on, then checks the others.
  await expect(page.getByText("Readiness: Not started.")).toBeVisible();
  await expect(page.getByText("10 questions, starting with:")).toBeVisible();
  await expect(
    page.getByRole("listitem").filter({ hasText: "not practised yet" }),
  ).toHaveCount(3);

  // The page never carries the answers.
  expect(await page.content()).not.toContain("Subtract 3 from both sides");

  await expect(
    page.getByRole("heading", {
      name: 'Which expression means "5 more than n"?',
    }),
  ).toBeVisible();
});
