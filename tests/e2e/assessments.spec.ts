import {
  addStudent,
  expect,
  newParentPage,
  openGroups,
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
  // Children's code standard 11: the student is told what a parent sees.
  await expect(
    page.getByText(/^Your parent can see your progress/),
  ).toContainText("They can't see the answers you typed.");
  await page.goto("/student/progress");
  await expect(
    page.getByRole("region", { name: "Timed checks and mock exams" }),
  ).toContainText("None yet");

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

  // Practice in another tab gives no help with the check's questions.
  const tab = await page.context().newPage();
  await tab.goto("/student/learn/mathematics/algebra/ALG-001-L01/practice");
  await tab.getByRole("button", { name: "Show a hint" }).click();
  await expect(
    tab.getByText(/This question is in your timed check/),
  ).toBeVisible();
  await tab.close();

  // The home page offers the way back to it.
  const home = await page.context().newPage();
  await home.goto("/student");
  await home
    .getByRole("link", { name: /^Your check is still running/ })
    .click();
  await expect(home).toHaveURL(url);
  await home.close();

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

  // Progress lists it, and the answers count as evidence.
  await page.goto("/student/progress");
  await expect(
    page.getByRole("region", { name: "Timed checks and mock exams" }),
  ).toContainText("1 out of 10");
  const progress = page.getByRole("region", { name: "Lessons practised" });
  await openGroups(
    progress,
    "Lessons practised",
    "Mathematics",
    "Algebra: Solving Linear Equations",
  );
  await expect(
    progress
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

test("a student takes a mock exam for an upcoming exam (ADR-018)", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Bea", pin: "4826" });
  await parent.getByRole("link", { name: /^Bea\b/ }).click();
  const form = parent
    .getByRole("region", { name: "Exams", exact: true })
    .getByRole("form", { name: "Add an exam" });
  await form.getByLabel("Subject").selectOption({ label: "Mathematics" });
  await form.getByLabel("Algebra: Solving Linear Equations").check();
  await form.getByLabel("Sequences").check();
  const inTwoWeeks = new Date(Date.now() + 14 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await form.getByLabel("Date").fill(inTwoWeeks);
  await form.getByLabel("Name (optional)").fill("End of term test");
  await form.getByRole("button", { name: "Add exam" }).click();
  await expect(form.getByRole("status")).toHaveText("Exam added.");
  // Parents see the exam, but only the student can start a mock exam.
  await expect(
    parent.getByRole("button", { name: /Start a mock exam/ }),
  ).toHaveCount(0);

  await page.goto("/student/sign-in");
  await signInStudent(page, username, "4826");
  await page.getByRole("link", { name: /^End of term test/ }).click();
  await page
    .getByRole("region", { name: "Coming up" })
    .getByRole("button", { name: "Start a mock exam for End of term test" })
    .click();
  await expect(page).toHaveURL(/\/student\/assessments\/[A-Za-z0-9-]+$/);
  await expect(
    page.getByRole("heading", {
      name: "Mock exam: Algebra: Solving Linear Equations, Sequences",
    }),
  ).toBeVisible();
  await expect(page.getByText("0 of 20 answered")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^(29|30):\d\d$/);

  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page.getByRole("button", { name: "Yes, finish" }).click();
  await expect(
    page.getByRole("heading", { name: "Your score: 0 out of 20" }),
  ).toBeVisible();

  await page.goto("/student/progress");
  await expect(
    page.getByRole("region", { name: "Timed checks and mock exams" }),
  ).toContainText("Mock exam: Algebra: Solving Linear Equations, Sequences");
});

test("a parent sets extra time and sees the results (ADR-018)", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Cal", pin: "3816" });
  await parent.getByRole("link", { name: /^Cal\b/ }).click();
  const checks = parent.getByRole("region", {
    name: "Timed checks and mock exams",
  });
  await expect(checks).toContainText(
    "Cal has not taken a timed check or mock exam yet.",
  );
  const exams = parent.getByRole("region", { name: "Exams", exact: true });
  await expect(exams.getByLabel("Extra time for Cal")).toHaveValue("0");
  // Extra time may show a special educational need: it needs the
  // parent's explicit consent (ADR-021).
  await exams.getByLabel("Extra time for Cal").selectOption("50% extra time");
  await expect(exams.getByRole("alert")).toHaveText(
    "Tick the consent box first, then choose the extra time for Cal.",
  );
  await expect(exams.getByLabel("Extra time for Cal")).toHaveValue("0");
  await exams.getByRole("checkbox", { name: /^I consent/ }).check();
  await exams.getByLabel("Extra time for Cal").selectOption("50% extra time");
  await expect(
    exams.getByRole("status").filter({ hasText: "50% extra time" }),
  ).toHaveText(
    "Saved: 50% extra time. Cal is asked to agree before it is used.",
  );

  await page.goto("/student/sign-in");
  await signInStudent(page, username, "3816");
  await expect(page).toHaveURL("/student");
  // The student decides too (ADR-025): normal time until they say yes.
  await page.goto("/student/learn/mathematics/algebra/revise");
  await expect(page.getByText(/about 15 minutes, no hints/)).toBeVisible();
  await page.getByRole("link", { name: "your Me page" }).click();
  const choice = page.getByRole("region", { name: "50% extra time" });
  await choice.getByRole("button", { name: "Yes, use my extra time" }).click();
  await expect(
    choice.getByRole("button", { name: "Stop using extra time" }),
  ).toBeVisible();
  await page.goto("/student/learn/mathematics/algebra/revise");
  // 10 questions: 15 minutes, plus half again, rounded up.
  await expect(
    page.getByText("23 minutes (with your 50% extra time)"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start a timed check" }).click();
  await expect(page).toHaveURL(/\/student\/assessments\/[A-Za-z0-9-]+$/);
  await expect(page.getByRole("timer")).toHaveText(/^2[23]:\d\d$/);
  await expect(page.getByText("0 of 10 answered")).toBeVisible();
  // The revision page stays in the DOM, hidden: ask for visible radios.
  await page.getByRole("radio", { name: "n + 5" }).check();
  await page.getByRole("button", { name: "Save answer" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Answer saved." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page.getByRole("button", { name: "Yes, finish" }).click();
  await expect(
    page.getByRole("heading", { name: "Your score: 1 out of 10" }),
  ).toBeVisible();

  // The parent sees the score, but not the questions or answers.
  await parent.reload();
  await expect(checks).toContainText(
    "Timed check: Algebra: Solving Linear Equations",
  );
  await expect(checks).toContainText("1 out of 10");
  await expect(checks.getByRole("link")).toHaveCount(0);
  await expect(
    parent
      .getByRole("region", { name: "Exams", exact: true })
      .getByLabel("Extra time for Cal"),
  ).toHaveValue("50");
  await expect(parent.getByText("Cal has agreed to use it.")).toBeVisible();
  await expect(
    parent.getByText(/^You gave consent on \d{1,2} \w+ \d{4}\./),
  ).toBeVisible();
});
