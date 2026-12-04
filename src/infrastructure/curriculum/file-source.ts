import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import type { RawCurriculumFile } from "@/modules/curriculum/validate";

/** Reads every curriculum JSON file under `root` (recursively). */
export function readCurriculumFiles(root: string): RawCurriculumFile[] {
  if (!existsSync(root)) return [];

  return readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((relative) => relative.endsWith(".json"))
    .sort()
    .map((relative) => {
      const posixPath = relative.split(path.sep).join("/");
      const text = readFileSync(path.join(root, relative), "utf8");
      try {
        return { path: posixPath, content: JSON.parse(text) as unknown };
      } catch (error) {
        return {
          path: posixPath,
          content: undefined,
          parseError: error instanceof Error ? error.message : String(error),
        };
      }
    });
}

export function curriculumFileExists(root: string) {
  return (relativePath: string) => existsSync(path.join(root, relativePath));
}
