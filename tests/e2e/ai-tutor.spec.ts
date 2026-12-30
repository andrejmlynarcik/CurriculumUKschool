import {
  addStudent,
  expect,
  newParentPage,
  signInStudent,
  test,
  uniqueUsername,
} from "./helpers";

test("the AI tutor needs the parent and the student to agree (ADR-019, ADR-025)", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, {
    username,
    displayName: "Ari",
    pin: "5291",
  });
  await parent.getByRole("link", { name: /^Ari\b/ }).click();

  const section = parent.getByRole("region", { name: "AI tutor" });
  const toggle = section.getByRole("checkbox", {
    name: "Let Ari use the AI tutor",
  });
  await expect(toggle).not.toBeChecked();
  await page.goto("/student/sign-in");
  await signInStudent(page, username, "5291");
  await expect(page.getByText("Hi, Ari!")).toBeVisible();
  await page.getByRole("link", { name: "Privacy and your choices" }).click();
  await expect(page).toHaveURL("/student/me");
  await expect(page.getByRole("heading", { name: "Your choices" })).toHaveCount(
    0,
  );
  await expect(section).toContainText("Their name and account are never sent");

  await toggle.check();
  await expect(section.getByRole("status")).toHaveText(
    "The AI tutor is on for Ari.",
  );
  await expect(section).toContainText("Ari hasn't agreed yet");

  await page.reload();
  const choice = page.getByRole("region", { name: "AI tutor" });
  await expect(choice).toContainText("We never send your name.");
  await choice
    .getByRole("button", { name: "Yes, I want to use the AI tutor" })
    .click();
  await expect(
    choice.getByRole("button", { name: "Stop using the AI tutor" }),
  ).toBeVisible();

  await parent.reload();
  await expect(section).toContainText("Ari has agreed to use it.");
  await expect(
    parent
      .getByRole("region", { name: "AI tutor" })
      .getByRole("checkbox", { name: "Let Ari use the AI tutor" }),
  ).toBeChecked();

  await parent
    .getByRole("region", { name: "AI tutor" })
    .getByRole("checkbox", { name: "Let Ari use the AI tutor" })
    .uncheck();
  await expect(
    parent.getByRole("region", { name: "AI tutor" }).getByRole("status"),
  ).toHaveText("The AI tutor is off for Ari.");
});
