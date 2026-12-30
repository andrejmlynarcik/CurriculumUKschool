import {
  addStudent,
  expect,
  newParentPage,
  signInStudent,
  test,
  uniqueUsername,
} from "./helpers";

test("a parent sees revision insights against each upcoming exam (M7 step 4)", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Lee", pin: "5938" });
  await expect(parent.getByText("Lee can now sign in.")).toBeVisible();
  await parent.getByRole("link", { name: /^Lee\b/ }).click();

  const insights = parent.getByRole("region", { name: "Revision insights" });
  await expect(insights).toContainText("No upcoming exams.");

  const form = parent
    .getByRole("region", { name: "Exams", exact: true })
    .getByRole("form", { name: "Add an exam" });
  await form.getByLabel("Subject").selectOption({ label: "Mathematics" });
  await form.getByLabel("Algebra: Solving Linear Equations").check();
  await form.getByLabel("Sequences").check();
  const inTwelveDays = new Date(Date.now() + 12 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await form.getByLabel("Date").fill(inTwelveDays);
  await form.getByLabel("Name (optional)").fill("Spring test");
  await form.getByRole("button", { name: "Add exam" }).click();
  await expect(form.getByRole("status")).toHaveText("Exam added.");

  const spring = insights.getByRole("listitem").filter({
    has: parent.getByRole("heading", { name: /^Spring test: in 1[123] days/ }),
  });
  await expect(spring).toContainText(
    "0 of 2 topics ready. Overall: Not started.",
  );
  await expect(spring).toContainText("No mock exam taken for this exam yet.");
  await expect(spring).toContainText(
    "Suggestion: Lee has not practised Algebra: Solving Linear Equations yet: start there.",
  );

  // The dashboard card shows the next exam.
  await parent.goto("/parent");
  await expect(
    parent.getByRole("listitem").filter({ hasText: username }),
  ).toContainText(
    /Next exam: Spring test, in 1[123] days\. 0 of 2 topics ready/,
  );

  // After a mock exam, its score shows against the exam.
  await page.goto("/student/sign-in");
  await signInStudent(page, username, "5938");
  await page.getByRole("link", { name: /^Spring test/ }).click();
  await page
    .getByRole("region", { name: "Coming up" })
    .getByRole("button", { name: "Start a mock exam for Spring test" })
    .click();
  await expect(page).toHaveURL(/\/student\/assessments\/[A-Za-z0-9-]+$/);
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page.getByRole("button", { name: "Yes, finish" }).click();
  await expect(
    page.getByRole("heading", { name: /^Your score: 0 out of \d+$/ }),
  ).toBeVisible();

  await parent.goBack();
  await parent.reload();
  await expect(spring).toContainText(/Latest mock exam: 0 out of \d+\./);
});
