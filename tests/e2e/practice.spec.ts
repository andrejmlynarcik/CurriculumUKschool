import {
  addStudent,
  expect,
  newParentPage,
  openGroups,
  signInStudent,
  test,
  uniqueUsername,
} from "./helpers";

const lesson = "/student/learn/mathematics/algebra/ALG-004-L01";

test("a student practises a lesson and gets feedback", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Jo", pin: "2749" });
  await expect(parent.getByText("Jo can now sign in.")).toBeVisible();
  await page.goto("/student/sign-in");
  await signInStudent(page, username, "2749");
  await expect(page).toHaveURL("/student");

  await page.goto(lesson);
  // Two-step equations build on one-step ones, not practised yet: advice,
  // never a lock.
  const advice = page.getByRole("region", { name: "This lesson builds on" });
  await expect(advice).toContainText("one-step linear equations");
  await expect(advice).toContainText("(you are at Not started)");
  await page.getByRole("link", { name: "Practise this lesson" }).click();
  await expect(page).toHaveURL(`${lesson}/practice`);

  // The page never carries the answers. Reload first: the lesson page
  // stays mounted (hidden) after client-side navigation.
  await page.reload();
  expect(await page.content()).not.toContain("Subtract 3 from both sides");

  const answer = page.getByLabel("Your answer (x = …)");
  const check = page.getByRole("button", { name: "Check answer" });

  // Question 1: wrong, then a hint, then right.
  await expect(
    page.getByRole("heading", { name: "Solve 4x + 3 = 27." }),
  ).toBeVisible();
  await answer.fill("15");
  await check.click();
  await expect(page.getByText(/Not quite/)).toBeVisible();
  await page.getByRole("button", { name: "Show a hint" }).click();
  await answer.fill("x = 6");
  await check.click();
  await expect(page.getByText("Correct, with hints!")).toBeVisible();
  await page.getByRole("button", { name: "Next question" }).click();

  // Question 2: ask to be shown how, then answer.
  await expect(
    page.getByRole("heading", { name: "Solve x ÷ 5 - 4 = 2." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show me how" }).click();
  await expect(
    page.getByRole("region", { name: "How to solve it" }),
  ).toContainText("x = 30");
  await answer.fill("30");
  await check.click();
  await expect(page.getByText("Correct, after seeing how!")).toBeVisible();
  await page.getByRole("button", { name: "Finish" }).click();

  await expect(
    page.getByRole("heading", { name: "Practice complete" }),
  ).toBeVisible();
  await expect(page.getByText(/0 were on your own/)).toBeVisible();
  await page.getByRole("link", { name: /^Next lesson:/ }).click();
  await expect(page).toHaveURL(
    "/student/learn/mathematics/algebra/ALG-005-L01",
  );

  // The server kept the evidence: both correct, neither without help.
  const summary = "2 of 2 questions correct, 0 without help";
  await page.goto("/student");
  // Home: practised today, and the next step is to try the lesson again.
  await expect(
    page.getByRole("listitem").filter({ hasText: /, today, practised/ }),
  ).toHaveCount(1);
  const next = page.getByRole("region", { name: "Carry on learning" });
  await expect(next).toContainText("Mathematics");
  await expect(
    next.getByRole("link", { name: "Try again: Solving two-step equations" }),
  ).toHaveAttribute("href", `${lesson}/practice`);

  await page.goto("/student/progress");
  const progress = page.getByRole("region", { name: "Lessons practised" });
  await openGroups(
    progress,
    "Lessons practised",
    "Mathematics",
    "Algebra: Solving Linear Equations",
  );
  await expect(
    progress.getByRole("listitem").filter({ hasText: "Solving two-step" }),
  ).toContainText(summary);

  // Mastery: answered, but never without help, so still Beginner. The
  // questions are reviewed, so it is not marked as a practice estimate.
  const objective = /Solve two-step linear equations/;
  const known = page.getByRole("region", { name: "What you know" });
  await openGroups(known, "Mathematics", "Algebra: Solving Linear Equations");
  const mastery = known.getByRole("listitem").filter({ hasText: objective });
  await expect(mastery).toContainText("Beginner");
  await expect(mastery).not.toContainText("practice estimate");
  await expect(mastery).toContainText("no question answered without help");

  // Revision: Beginner, so due a day after practising, not now.
  await openGroups(
    page.getByRole("region", { name: "Revision due" }),
    "Revision due",
  );
  await expect(
    page
      .getByRole("region", { name: "Coming up" })
      .getByRole("listitem")
      .filter({ hasText: objective }),
  ).toContainText("try again 1 day after practising");
  await expect(page.getByText("Nothing is due now.")).toBeVisible();

  // Achievements: two correct answers with help, 5 XP each.
  const achievements = page.getByRole("region", { name: "Achievements" });
  await expect(achievements).toContainText("XP10");
  await expect(
    achievements.getByRole("listitem").filter({ hasText: "First steps" }),
  ).toContainText("(earned)");

  // The parent sees the same.
  await parent.reload();
  // The dashboard summarises Jo before the parent opens the details.
  const card = parent
    .getByRole("list", { name: "Your students" })
    .getByRole("listitem")
    .filter({ hasText: username });
  // The total grows as topics are added, so only the counts Jo changed are fixed.
  await expect(card).toContainText(
    /Mathematics: 1 of \d+ objectives started, 0 at Confident or above\./,
  );
  await expect(card).toContainText("1 knowledge gap · 0 due for revision");
  await expect(card).toContainText(
    "Next: Practise Solving two-step equations again, trying without hints first.",
  );
  await parent.getByRole("link", { name: /^Jo\b/ }).click();
  const parentProgress = parent.getByRole("region", { name: "Progress" });
  await openGroups(
    parentProgress,
    "Mathematics",
    "Algebra: Solving Linear Equations",
  );
  const parentMastery = parent.getByRole("region", { name: "Mastery" });
  await openGroups(
    parentMastery,
    "Mathematics",
    "Algebra: Solving Linear Equations",
  );
  await expect(
    parentProgress
      .getByRole("listitem")
      .filter({ hasText: "Solving two-step" }),
  ).toContainText(summary);
  await expect(
    parentMastery.getByRole("listitem").filter({ hasText: objective }),
  ).toContainText(/Beginner(?! \(practice estimate\))/);

  // Two-step equations is a gap: answered, but never without help. So
  // the first step is to practise it again; then the first lesson, in
  // any subject, that builds on nothing.
  await expect(
    parent.getByRole("region", { name: "Knowledge gaps" }),
  ).toContainText(
    "Not yet answered without help. 3 answers, 2 correct, but none correct without hints or a worked example yet.",
  );
  const steps = parent
    .getByRole("region", { name: "Suggested next steps" })
    .getByRole("listitem");
  await expect(steps).toHaveCount(2);
  await expect(steps.nth(0)).toContainText(
    "Practise Solving two-step equations again, trying without hints first.",
  );
  await expect(steps.nth(1)).toContainText(
    /^Start .+\.Why: It is the next lesson, and it builds on nothing earlier here\.$/,
  );

  // Exam readiness per topic (ADR-016): algebra is under way, ratio is not.
  const readiness = parent
    .getByRole("region", { name: "Exam readiness" })
    .getByRole("listitem");
  const algebraReadiness = readiness.filter({
    has: parent.getByRole("heading", { name: "Algebra" }),
  });
  await expect(algebraReadiness).toContainText("Building up");
  await expect(algebraReadiness).not.toContainText("practice estimate");
  await expect(algebraReadiness).toContainText(
    "Solve two-step linear equations",
  );
  await expect(
    readiness.filter({
      has: parent.getByRole("heading", { name: "Ratio and Proportion" }),
    }),
  ).toContainText(
    "No objective in Ratio and Proportion has been practised yet.",
  );

  // The parent also sees each answer, newest first, in words.
  const history = parent.getByRole("region", { name: "Recent answers" });
  await expect(history).toContainText(
    "3 answers: 2 correct, 0 of them on their own.",
  );
  const answers = history.getByRole("listitem");
  await expect(answers).toHaveCount(3);
  await expect(answers.nth(0)).toContainText("Solve x ÷ 5 - 4 = 2.");
  await expect(answers.nth(0)).toContainText(
    "Correct, after seeing the worked solution",
  );
  await expect(answers.nth(1)).toContainText("Correct, with hints");
  await expect(answers.nth(2)).toContainText("Not correct");
});

test("practice answers need a student session", async ({ page, request }) => {
  await page.goto(`${lesson}/practice`);
  await expect(page).toHaveURL("/student/sign-in");

  const response = await request.post(
    "/api/v1/practice/questions/ALG-004-Q001/attempts",
    {
      headers: { origin: new URL(page.url()).origin },
      data: {
        response: { type: "text", text: "5" },
      },
    },
  );
  expect(response.status()).toBe(401);

  const hint = await request.post(
    "/api/v1/practice/questions/ALG-004-Q001/hints",
    { headers: { origin: new URL(page.url()).origin }, data: { index: 0 } },
  );
  expect(hint.status()).toBe(401);
});

test("practice starts with what the student has not shown yet", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Sam", pin: "2749" });
  await expect(parent.getByText("Sam can now sign in.")).toBeVisible();
  await page.goto("/student/sign-in");
  await signInStudent(page, username, "2749");
  await expect(page).toHaveURL("/student");

  // Sam answers the first question on their own.
  const answered = await page.request.post(
    "/api/v1/practice/questions/ALG-004-Q001/attempts",
    {
      headers: { origin: new URL(page.url()).origin },
      data: { response: { type: "text", text: "x = 6" } },
    },
  );
  expect(await answered.json()).toMatchObject({
    result: "correct",
    support: "independent",
  });

  // So practice starts with the second question, and the first is review.
  await page.goto(`${lesson}/practice`);
  await expect(
    page.getByText("The 1 you have come at the end, as review."),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Solve x ÷ 5 - 4 = 2." }),
  ).toBeVisible();
  await page.getByLabel("Your answer (x = …)").fill("30");
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText("Correct, on your own!")).toBeVisible();
  await page.getByRole("button", { name: "Next question" }).click();
  await expect(
    page.getByText(/Question 2 of 2 · Review: you answered this on your own/),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Solve 4x + 3 = 27." }),
  ).toBeVisible();
});
