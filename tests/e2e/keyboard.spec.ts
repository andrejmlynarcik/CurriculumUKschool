import type { Locator, Page } from "@playwright/test";

import {
  addStudent,
  expect,
  newParentPage,
  signInStudent,
  test,
  uniqueUsername,
} from "./helpers";

/** Presses a button with the keyboard only. */
async function press(page: Page, button: Locator) {
  await button.focus();
  await page.keyboard.press("Enter");
}

test("a keyboard user keeps their place in practice and a timed check", async ({
  browser,
  page,
}) => {
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Ada", pin: "2749" });
  await expect(parent.getByText("Ada can now sign in.")).toBeVisible();
  await page.goto("/student/sign-in");
  await signInStudent(page, username, "2749");
  await expect(page).toHaveURL("/student");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const focusedTag = () =>
    page.evaluate(() => document.activeElement?.tagName ?? "");

  await page.goto("/student/learn/mathematics/algebra/ALG-004-L01/practice");
  await page.getByLabel("Your answer (x = …)").fill("15");
  await press(page, button("Check answer"));
  await expect(page.getByText(/Not quite/)).toBeVisible();
  await expect(button("Check answer")).toBeFocused();
  await press(page, button("Show a hint"));
  await expect(button("Another hint")).toBeFocused();
  await press(page, button("Show me how"));
  await expect(
    page.getByRole("region", { name: "How to solve it" }),
  ).toBeFocused();
  await press(page, button("Skip to the next question"));
  await expect(page.getByText(/^Question 2 of/)).toBeVisible();
  await expect.poll(focusedTag).toBe("H2");

  await page.goto("/student/learn/mathematics/algebra/revise");
  await press(page, button("Start a timed check"));
  await expect(page.getByRole("timer")).toBeVisible();
  await press(page, button("Next question"));
  await expect(page.getByText(/^Question 2 of/)).toBeVisible();
  await expect.poll(focusedTag).toBe("H2");
  await press(page, button("Finish"));
  await expect(page.getByText(/Finish now and see your results/)).toBeFocused();
  await press(page, button("Keep going"));
  await expect(button("Finish")).toBeFocused();
  await press(page, button("Finish"));
  await press(page, button("Yes, finish"));
  await expect(
    page.getByRole("heading", { name: /^Your score/ }),
  ).toBeVisible();
  await expect(page.getByRole("main")).toBeFocused();
});
