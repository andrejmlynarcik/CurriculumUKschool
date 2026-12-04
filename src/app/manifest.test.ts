// @vitest-environment node
import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import manifest from "./manifest";

describe("web app manifest", () => {
  const result = manifest();

  it("has the fields browsers need to offer installation", () => {
    expect(result).toMatchObject({
      name: "Year 8 Learning Adventure",
      short_name: expect.any(String),
      start_url: "/",
      display: "standalone",
    });
  });

  it("includes 192px and 512px icons and a maskable icon", () => {
    const icons = result.icons ?? [];

    expect(icons.map((icon) => icon.sizes)).toEqual(
      expect.arrayContaining(["192x192", "512x512"]),
    );
    expect(icons.some((icon) => icon.purpose === "maskable")).toBe(true);
  });

  it("points only at icon files that exist in public/", () => {
    for (const icon of result.icons ?? []) {
      const file = path.resolve(__dirname, "../../public", `.${icon.src}`);
      expect(existsSync(file), icon.src).toBe(true);
    }
  });
});
