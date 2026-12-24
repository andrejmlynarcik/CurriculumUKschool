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

  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Learn", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Choose a subject" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Mathematics" }).click();
  await expect(page).toHaveURL("/student/learn/mathematics");
  // The header keeps up with client-side page changes.
  await expect(page.getByRole("banner")).toContainText(
    "Signed in as a student",
  );
  await page.getByRole("link", { name: /Algebra/ }).click();
  await expect(page).toHaveURL("/student/learn/mathematics/algebra");

  const lessons = page
    .getByRole("list", { name: "Lessons" })
    .getByRole("listitem");
  await expect(lessons).toHaveCount(6);
  await expect(lessons.first()).toContainText("Lesson 1:");
  // Reviewed content carries no draft label.
  await expect(lessons.first()).not.toContainText("Draft: not reviewed yet");

  // Open the first lesson and move on to the next one.
  await lessons.first().getByRole("link").click();
  await expect(page).toHaveURL(
    "/student/learn/mathematics/algebra/ALG-001-L01",
  );
  // Earlier pages stay mounted but hidden, so look inside the lesson.
  const article = page.getByRole("article");
  await expect(
    article.getByRole("heading", {
      level: 1,
      name: "Letters, variables and expressions",
    }),
  ).toBeVisible();
  await expect(article.getByText("Lesson 1 of 6")).toBeVisible();
  await expect(
    article.getByRole("heading", { name: "By the end you will be able to" }),
  ).toBeVisible();
  await expect(article.getByText("Draft: not reviewed yet")).toHaveCount(0);
  await page.getByRole("link", { name: /^Next:/ }).click();
  await expect(page).toHaveURL(
    "/student/learn/mathematics/algebra/ALG-002-L01",
  );
  await expect(
    page.getByRole("article").getByText("Lesson 2 of 6"),
  ).toBeVisible();

  // Breadcrumbs lead back.
  await page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("link", { name: "Algebra" })
    .click();
  await expect(page).toHaveURL("/student/learn/mathematics/algebra");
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

test("unknown subjects, topics and lessons are not found", async ({
  browser,
  page,
}) => {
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
    "/student/learn/mathematics/algebra/ALG-999-L01",
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible();
  }
});

test("a lesson shows its graph, named for screen readers", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Kit", pin: "3816" });
  await expect(parent.getByText("Kit can now sign in.")).toBeVisible();

  await page.goto("/student/sign-in");
  await signInStudent(page, username, "3816");
  await expect(page).toHaveURL("/student");

  await page.goto(
    "/student/learn/mathematics/straight-line-graphs/GRA-002-L01",
  );
  await expect(
    page.getByRole("img", { name: /^Four lines on a grid from -5 to 5/ }),
  ).toBeVisible();
});
