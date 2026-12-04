import { expect, test } from "@playwright/test";

import {
  addStudent,
  newParentPage,
  signInStudent,
  uniqueUsername,
} from "./helpers";

test("signed-out visitors are sent to the right sign-in page", async ({
  page,
}) => {
  await page.goto("/parent");
  await expect(page).toHaveURL("/parent/sign-in");
  await page.goto("/student");
  await expect(page).toHaveURL("/student/sign-in");
});

test("each account sees only what it is allowed to", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Kim", pin: "2749" });
  await parent.getByRole("link", { name: "Kim" }).click();
  await expect(
    parent.getByRole("heading", { level: 1, name: "Kim" }),
  ).toBeVisible();
  const studentPage = new URL(parent.url()).pathname;

  // Another parent cannot tell that the student exists.
  const otherParent = await newParentPage(browser);
  await otherParent.goto(studentPage);
  await expect(
    otherParent.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();

  // A student cannot use parent pages or parent APIs.
  await page.goto("/student/sign-in");
  await signInStudent(page, username, "2749");
  await expect(page).toHaveURL("/student");
  await page.goto("/parent");
  await expect(page).toHaveURL("/parent/sign-in");
  await page.goto(studentPage);
  await expect(page).toHaveURL("/parent/sign-in");
  const status = await page.evaluate(async () => {
    const response = await fetch("/api/v1/parent/students", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        username: "x_y_z",
        displayName: "X",
        pin: "5081",
      }),
    });
    return response.status;
  });
  expect(status).toBe(403);
});
