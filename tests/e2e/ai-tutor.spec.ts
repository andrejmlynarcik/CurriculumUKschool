import {
  addStudent,
  expect,
  newParentPage,
  test,
  uniqueUsername,
} from "./helpers";

test("the AI tutor is off until the parent turns it on (ADR-019)", async ({
  browser,
}) => {
  const parent = await newParentPage(browser);
  await addStudent(parent, {
    username: uniqueUsername(),
    displayName: "Ari",
    pin: "5291",
  });
  await parent.getByRole("link", { name: /^Ari\b/ }).click();

  const section = parent.getByRole("region", { name: "AI tutor" });
  const toggle = section.getByRole("checkbox", {
    name: "Let Ari use the AI tutor",
  });
  await expect(toggle).not.toBeChecked();
  await expect(section).toContainText("Their name and account are never sent");

  await toggle.check();
  await expect(section.getByRole("status")).toHaveText(
    "The AI tutor is on for Ari.",
  );
  await parent.reload();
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
