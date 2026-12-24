import { readFileSync } from "node:fs";

import type { Page } from "@playwright/test";

import {
  addStudent,
  expect,
  newParentPage,
  signInStudent,
  test,
  uniqueUsername,
} from "./helpers";

/**
 * Automated accessibility checks: axe-core's WCAG 2.2 A and AA rules, and
 * no sideways scrolling at 320 pixels, which is also what someone sees at
 * 400% zoom. They find common faults, not every fault.
 */
const axe = readFileSync("node_modules/axe-core/axe.min.js", "utf8");

interface AxeResult {
  violations: { id: string; help: string; nodes: { html: string }[] }[];
}

async function problemsOn(page: Page): Promise<string[]> {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => {
    for (const group of document.querySelectorAll("details")) group.open = true;
  });
  await page.evaluate(axe);
  const problems = await page.evaluate(async () => {
    const { axe } = window as unknown as {
      axe: { run(root: Document, options: object): Promise<AxeResult> };
    };
    const { violations } = await axe.run(document, {
      runOnly: [
        "wcag2a",
        "wcag2aa",
        "wcag21a",
        "wcag21aa",
        "wcag22aa",
        "best-practice",
      ],
    });
    return violations.map(
      ({ id, help, nodes }) =>
        `${id}: ${help} (${nodes[0]?.html.slice(0, 160)})`,
    );
  });

  const size = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 640 });
  const tooWide = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    if (scrollWidth <= clientWidth) return [];
    return [...document.querySelectorAll("body *")]
      .filter((e) => e.getBoundingClientRect().right > clientWidth + 1)
      .slice(0, 2)
      .map((e) => `wider than 320px: ${e.outerHTML.slice(0, 160)}`);
  });
  if (size) await page.setViewportSize(size);
  return [...problems, ...tooWide];
}

test("the accessibility check finds a deliberate fault", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    document
      .querySelector("main")
      ?.insertAdjacentHTML(
        "beforeend",
        '<button></button><p style="width:600px">wide</p>',
      );
  });
  const problems = (await problemsOn(page)).join("\n");
  expect(problems).toContain("button-name");
  expect(problems).toContain("wider than 320px");
});

test("public pages have no known accessibility faults", async ({ page }) => {
  const results: Record<string, string[]> = {};
  for (const path of [
    "/",
    "/privacy",
    "/privacy/students",
    "/terms",
    "/terms/students",
    "/parent/sign-in",
    "/student/sign-in",
    "/admin/sign-in",
    "/no-such-page",
  ]) {
    await page.goto(path);
    results[path] = await problemsOn(page);
  }
  await page.goto("/parent/sign-in");
  await page.getByRole("button", { name: "Create" }).first().click();
  results["sign-up form"] = await problemsOn(page);
  expect(withProblems(results)).toEqual({});
});

test("signed-in pages have no known accessibility faults", async ({
  browser,
  page,
}) => {
  test.setTimeout(120_000);
  const parent = await newParentPage(browser);
  const username = uniqueUsername();
  await addStudent(parent, { username, displayName: "Ada", pin: "2749" });
  await expect(parent.getByText("Ada can now sign in.")).toBeVisible();
  await page.goto("/student/sign-in");
  await signInStudent(page, username, "2749");
  await expect(page).toHaveURL("/student");

  const results: Record<string, string[]> = {};
  const topic = "/student/learn/mathematics/algebra";
  const lesson = `${topic}/ALG-004-L01`;
  for (const path of [
    "/student",
    "/student/progress",
    "/student/me",
    "/student/exams",
    "/student/learn",
    "/student/learn/mathematics",
    topic,
    lesson,
    "/student/learn/mathematics/straight-line-graphs",
  ]) {
    await page.goto(path);
    results[path] = await problemsOn(page);
  }

  // The student menu fits on one line on the smallest phone.
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/student");
  const menu = page.getByRole("navigation", { name: "Main" });
  await expect(menu.getByRole("link")).toHaveCount(4);
  const boxes = await Promise.all(
    (await menu.getByRole("link").all()).map((link) => link.boundingBox()),
  );
  expect(new Set(boxes.map((box) => Math.round(box!.y))).size).toBe(1);
  await page.setViewportSize(size);

  await page.goto(`${lesson}/practice`);
  await page.getByLabel("Your answer (x = …)").fill("15");
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText(/Not quite/)).toBeVisible();
  results["practice feedback"] = await problemsOn(page);

  await page.goto(`${topic}/revise`);
  results["revise"] = await problemsOn(page);
  await page.getByRole("button", { name: "Start a timed check" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  results["timed check"] = await problemsOn(page);
  await page.getByRole("button", { name: /^Finish/ }).click();
  results["finishing"] = await problemsOn(page);

  await parent.goto("/parent");
  results["/parent"] = await problemsOn(parent);
  await parent.getByRole("button", { name: "Add student" }).click();
  await expect(
    parent.getByText("Please fix the highlighted fields."),
  ).toBeVisible();
  results["add student, with mistakes"] = await problemsOn(parent);
  await parent.getByRole("link", { name: /^Ada\b/ }).click();
  await expect(
    parent.getByRole("heading", { level: 1, name: "Ada" }),
  ).toBeVisible();
  results["parent student page"] = await problemsOn(parent);

  expect(withProblems(results)).toEqual({});
});

function withProblems(results: Record<string, string[]>) {
  return Object.fromEntries(
    Object.entries(results).filter(([, problems]) => problems.length > 0),
  );
}
