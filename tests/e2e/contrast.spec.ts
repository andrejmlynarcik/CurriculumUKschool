import type { Page } from "@playwright/test";

import {
  addStudent,
  expect,
  newParentPage,
  signInStudent,
  test,
  uniqueUsername,
} from "./helpers";

interface LowContrast {
  text: string;
  ratio: number;
  color: string;
  background: string;
}

/**
 * Every visible text on the page against its effective background,
 * using the WCAG 2 contrast ratio: at least 4.5:1, or 3:1 for large
 * text (24px, or 18.66px bold).
 */
async function lowContrastText(page: Page): Promise<LowContrast[]> {
  return page.evaluate(() => {
    // Tailwind 4 colours are oklch(); a canvas turns any CSS colour
    // into sRGB bytes.
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const parse = (value: string) => {
      if (!value || value === "transparent") return null;
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = "rgba(0, 0, 0, 0)";
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, alpha = 0] = context.getImageData(
        0,
        0,
        1,
        1,
      ).data;
      return { r, g, b, a: alpha / 255 };
    };
    const luminance = ({ r, g, b }: { r: number; g: number; b: number }) => {
      const channel = (v: number) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    };
    const backgroundOf = (element: Element | null) => {
      for (let node = element; node; node = node.parentElement) {
        const bg = parse(getComputedStyle(node).backgroundColor);
        if (bg && bg.a > 0) return bg;
      }
      return (
        parse(getComputedStyle(document.body).backgroundColor) ?? {
          r: 255,
          g: 255,
          b: 255,
          a: 1,
        }
      );
    };

    const problems: LowContrast[] = [];
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      const element = node.parentElement;
      if (!text || !element) continue;
      if (element.closest("[hidden], [aria-hidden=true], script, style")) {
        continue;
      }
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      if (
        style.visibility === "hidden" ||
        style.display === "none" ||
        box.width === 0 ||
        box.height === 0 ||
        Number(style.opacity) < 0.1
      ) {
        continue;
      }
      const color = parse(style.color);
      if (!color) continue;
      const background = backgroundOf(element);
      const [light, dark] = [luminance(color), luminance(background)].sort(
        (a, b) => b - a,
      );
      const ratio = (light! + 0.05) / (dark! + 0.05);
      const size = parseFloat(style.fontSize);
      const large =
        size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) {
        problems.push({
          text: text.slice(0, 60),
          ratio: Math.round(ratio * 100) / 100,
          color: style.color,
          background: `rgb(${background.r}, ${background.g}, ${background.b})`,
        });
      }
    }
    return problems;
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`main pages are readable in ${colorScheme} mode`, async ({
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

    const lesson = "/student/learn/mathematics/algebra/ALG-004-L01";
    const pages: [Page, string][] = [
      [page, "/"],
      [page, "/privacy"],
      [page, "/privacy/students"],
      [page, "/terms"],
      [page, "/terms/students"],
      [page, "/student"],
      [page, "/student/progress"],
      [page, "/student/me"],
      [page, "/student/exams"],
      [page, "/student/learn"],
      [page, "/student/learn/mathematics/algebra"],
      [page, lesson],
      [page, `${lesson}/practice`],
      [parent, "/parent"],
    ];
    const results: Record<string, LowContrast[]> = {};
    for (const [tab, path] of pages) {
      await tab.emulateMedia({ colorScheme });
      await tab.goto(path);
      await tab.waitForLoadState("networkidle");
      results[path] = await lowContrastText(tab);
    }

    // Practice feedback, and the parent's student page with its forms.
    await page.getByLabel("Your answer (x = …)").fill("15");
    await page.getByRole("button", { name: "Check answer" }).click();
    await expect(page.getByText(/Not quite/)).toBeVisible();
    await page.getByRole("button", { name: "Show a hint" }).click();
    results["practice feedback"] = await lowContrastText(page);

    await parent.getByRole("link", { name: /^Ada\b/ }).click();
    await parent.getByLabel(/Type the username/).fill("wrong");
    await parent.getByRole("button", { name: "Delete account" }).click();
    await expect(parent.getByText(/Nothing was deleted/)).toBeVisible();
    results["parent student page"] = await lowContrastText(parent);

    await page.goto("/student/sign-in");
    results["/student/sign-in"] = await lowContrastText(page);

    expect(
      Object.fromEntries(
        Object.entries(results).filter(([, problems]) => problems.length > 0),
      ),
    ).toEqual({});
  });
}
