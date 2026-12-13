import {
  addStudent,
  expect,
  newParentPage,
  signInStudent,
  test,
  uniqueUsername,
} from "./helpers";

test("a student takes a timed check and sees results at the end (ADR-018)", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Ali", pin: "7295" });
  await expect(parent.getByText("Ali can now sign in.")).toBeVisible();
  await page.goto("/student/sign-in");
  await signInStudent(page, username, "7295");
  await expect(page).toHaveURL("/student");
  await expect(
    page.getByRole("region", { name: "Timed checks" }),
  ).toContainText("No timed checks yet.");

  await page.goto("/student/learn/mathematics/algebra/revise");
  await page.getByRole("button", { name: "Start a timed check" }).click();
  await expect(page).toHaveURL(/\/student\/assessments\/[A-Za-z0-9-]+$/);
  const url = page.url();
  await expect(page.getByRole("timer")).toHaveText(/^1[45]:\d\d$/);
  await expect(page.getByText("0 of 10 answered")).toBeVisible();

  // No answers, explanations or hints reach the page.
  await page.reload();
  const html = await page.content();
  expect(html).not.toContain("start with n and add 5");
  await expect(page.getByRole("button", { name: /hint/i })).toHaveCount(0);

  // Question 1: right, but no feedback until the end.
  await expect(
    page.getByRole("heading", {
      name: 'Which expression means "5 more than n"?',
    }),
  ).toBeVisible();
  await page.getByLabel("n + 5").check();
  await page.getByRole("button", { name: "Save answer" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Answer saved." }),
  ).toBeVisible();
  await expect(page.getByText(/Correct/)).toHaveCount(0);

  // Question 2: an unreadable answer is refused, then a wrong one saved.
  await page.getByRole("button", { name: "Next question" }).click();
  await page.getByLabel("Your answer").fill("lots");
  await page.getByRole("button", { name: "Save answer" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Type a number" }),
  ).toHaveText("Type a number, like 7, -3 or 2.5.");
  await page.getByLabel("Your answer").fill("30");
  await page.getByRole("button", { name: "Save answer" }).click();
  await expect(page.getByText("2 of 10 answered")).toBeVisible();

  // Leaving and coming back resumes the same check.
  await page.goto("/student/learn/mathematics/algebra/revise");
  await page.getByRole("button", { name: "Start a timed check" }).click();
  await expect(page).toHaveURL(url);
  await expect(page.getByText("2 of 10 answered")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Question 1, answered" }),
  ).toBeVisible();

  // Finishing asks first, then shows the results.
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await expect(
    page.getByText("You have 8 questions without an answer."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Yes, finish" }).click();
  await expect(
    page.getByRole("heading", { name: "Your score: 1 out of 10" }),
  ).toBeVisible();
  await expect(page.getByText(/You answered 2 of 10 questions/)).toBeVisible();
  const questions = page.getByRole("region", { name: "Each question" });
  const second = questions.getByRole("listitem").nth(1);
  await expect(second).toContainText("Not correct");
  await expect(second).toContainText("Answer: 27");
  await expect(questions.getByRole("listitem").nth(2)).toContainText(
    "Not answered",
  );

  // The dashboard lists it, and the answers count as evidence.
  await page.goto("/student");
  await expect(
    page.getByRole("region", { name: "Timed checks" }),
  ).toContainText("1 out of 10");
  await expect(
    page
      .getByRole("region", { name: "Your progress" })
      .getByRole("listitem")
      .filter({ hasText: /variables and expressions/i }),
  ).toContainText(/1 of \d+ questions correct, 1 without help/);
});

test("assessment APIs need a signed-in student", async ({
  request,
  baseURL,
}) => {
  const response = await request.post("/api/v1/student/assessments", {
    data: { kind: "topic_check", subjectId: "mathematics", topicId: "algebra" },
    headers: { origin: new URL(baseURL!).origin },
  });
  expect(response.status()).toBe(401);
});
