import { describe, expect, it, vi } from "vitest";

import { staticCatalog } from "./catalog";
import { refreshingCatalog } from "./load";

const subject = (name: string) => ({ id: name, name, topics: [] });

describe("refreshingCatalog", () => {
  it("loads once, then again after the refresh interval", async () => {
    let time = 0;
    const load = vi
      .fn()
      .mockResolvedValueOnce(staticCatalog([subject("first")]))
      .mockResolvedValueOnce(staticCatalog([subject("second")]));
    const catalog = refreshingCatalog(load, 1000, () => time);

    expect(await catalog.listSubjects()).toEqual([subject("first")]);
    time = 999;
    expect(await catalog.listSubjects()).toEqual([subject("first")]);
    expect(load).toHaveBeenCalledTimes(1);
    time = 1000;
    expect(await catalog.listSubjects()).toEqual([subject("second")]);
  });

  it("does not keep a failed load", async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error("Firestore unavailable"))
      .mockResolvedValueOnce(staticCatalog([subject("maths")]));
    const catalog = refreshingCatalog(load, 60_000, () => 0);

    await expect(catalog.listSubjects()).rejects.toThrow(
      "Firestore unavailable",
    );
    expect(await catalog.listSubjects()).toEqual([subject("maths")]);
  });
});
