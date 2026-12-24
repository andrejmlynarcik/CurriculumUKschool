import {
  addStudent,
  expect,
  newParentPage,
  signInStudent,
  test,
  uniqueUsername,
} from "./helpers";

/** A London date some days from now, as the date picker takes it. */
function daysFromNow(days: number): string {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
  }).format(new Date());
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

test("a parent adds an exam, then lets the student add their own (ADR-017)", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Kim", pin: "3816" });
  await parent.getByRole("link", { name: /^Kim\b/ }).click();

  // The parent adds an algebra exam.
  const exams = parent.getByRole("region", { name: "Exams", exact: true });
  await expect(exams).toContainText("No exams added yet.");
  const form = exams.getByRole("form", { name: "Add an exam" });
  await form.getByLabel("Subject").selectOption({ label: "Mathematics" });
  await form.getByLabel("Algebra: Solving Linear Equations").check();
  await form.getByLabel("Sequences").check();
  await form.getByLabel("Date").fill(daysFromNow(30));
  await form.getByLabel("Name (optional)").fill("Spring maths test");
  await form.getByRole("button", { name: "Add exam" }).click();
  await expect(form.getByRole("status")).toHaveText("Exam added.");

  const springTest = exams.getByRole("listitem").filter({
    has: parent.getByRole("heading", { name: "Spring maths test" }),
  });
  await expect(springTest).toContainText("in 30 days");
  await expect(springTest).toContainText("added by a parent");
  await expect(springTest).toContainText(
    "Algebra: Solving Linear Equations: Not started",
  );
  await expect(springTest).toContainText("Sequences: Not started");

  // An exam in the past is refused, with the reason. The form starts
  // again from the first subject after an exam is added.
  await form.getByLabel("Subject").selectOption({ label: "Mathematics" });
  await form.getByLabel("Sequences").check();
  await form.getByLabel("Date").fill(daysFromNow(-1));
  await form.getByRole("button", { name: "Add exam" }).click();
  await expect(form.getByRole("alert")).toHaveText(
    "Choose today or a later date.",
  );

  // The student sees it, and cannot add exams yet.
  await page.goto("/student/sign-in");
  await signInStudent(page, username, "3816");
  await page.getByRole("link", { name: /^Spring maths test/ }).click();
  await expect(page).toHaveURL("/student/exams");
  const comingUp = page.getByRole("region", { name: "Coming up" });
  await expect(comingUp).toContainText("Spring maths test");
  await expect(comingUp).toContainText("in 30 days");
  await expect(comingUp.getByRole("form", { name: "Add an exam" })).toHaveCount(
    0,
  );
  await expect(comingUp.getByRole("button", { name: /^Remove/ })).toHaveCount(
    0,
  );

  // The parent lets Kim add their own exams.
  await exams.getByLabel("Let Kim add their own exams").check();
  await expect(
    exams.getByText("Kim can now add their own exams."),
  ).toBeVisible();

  await page.reload();
  const studentForm = comingUp.getByRole("form", { name: "Add an exam" });
  await studentForm
    .getByLabel("Subject")
    .selectOption({ label: "Mathematics" });
  await studentForm.getByLabel("Ratio and Proportion").check();
  await studentForm.getByLabel("Date").fill(daysFromNow(10));
  await studentForm.getByRole("button", { name: "Add exam" }).click();
  await expect(studentForm.getByRole("status")).toHaveText("Exam added.");

  // Kim's own exam can be removed by Kim; the parent's cannot.
  const kimsExam = comingUp
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "Mathematics exam" }) });
  await expect(kimsExam).toContainText("in 10 days");
  await expect(
    comingUp.getByRole("button", { name: "Remove Spring maths test" }),
  ).toHaveCount(0);
  await kimsExam
    .getByRole("button", { name: "Remove Mathematics exam" })
    .click();
  await expect(
    comingUp.getByRole("heading", { name: "Mathematics exam" }),
  ).toHaveCount(0);

  // The parent removes their exam.
  await exams.getByRole("button", { name: "Remove Spring maths test" }).click();
  await expect(exams).toContainText("No exams added yet.");
});

test("exam APIs need a signed-in account", async ({ request, baseURL }) => {
  const exam = {
    subjectId: "mathematics",
    topicIds: ["algebra"],
    date: daysFromNow(5),
  };
  const headers = { origin: new URL(baseURL!).origin };
  const student = await request.post("/api/v1/student/exams", {
    data: exam,
    headers,
  });
  expect(student.status()).toBe(401);
  const parent = await request.post("/api/v1/parent/students/someone/exams", {
    data: exam,
    headers,
  });
  expect(parent.status()).toBe(401);
});
