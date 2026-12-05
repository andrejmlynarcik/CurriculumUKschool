import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";

import { getServerEnv } from "@/infrastructure/config/server-env";
import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import type { CurriculumCatalog } from "@/modules/curriculum/catalog";
import {
  catalogFromSource,
  refreshingCatalog,
  type CurriculumSource,
} from "@/modules/curriculum/load";
import { itemsToFiles } from "@/modules/curriculum/versioning";

import { curriculumFileExists, readCurriculumFiles } from "./file-source";
import { createFirestoreCurriculumStore } from "./firestore-store";

/** Authoring copy of the curriculum, shipped with the app (ADR-002). */
export const curriculumRoot = path.join(process.cwd(), "curriculum");

/** How long a server keeps imported curriculum before reading it again. */
export const curriculumRefreshMs = 5 * 60_000;

/** The Git authoring copy as a curriculum source. */
export function fileCurriculumSource(root = curriculumRoot): CurriculumSource {
  return {
    files: readCurriculumFiles(root),
    fileExists: curriculumFileExists(root),
    readBody: (file) => readFileSync(path.join(root, file), "utf8"),
  };
}

/** Imported curriculum read back from Firestore, as a curriculum source. */
export async function firestoreCurriculumSource(): Promise<CurriculumSource> {
  const items =
    await createFirestoreCurriculumStore(getAdminFirestore()).listCurrent();
  if (items.length === 0) {
    throw new Error(
      "No curriculum has been imported into Firestore yet. Run " +
        "`npm run curriculum:import` (docs/CURRICULUM_FORMAT.md).",
    );
  }
  const { files, bodies } = itemsToFiles(items);
  return {
    files,
    fileExists: (file) => bodies.has(file),
    readBody: (file) => bodies.get(file) ?? "",
  };
}

let catalog: CurriculumCatalog | undefined;

/**
 * The curriculum catalog. CURRICULUM_SOURCE chooses where it comes from:
 * the imported copy in Firestore (authoritative, ADR-002) or the Git
 * authoring copy. Either way, invalid content is never served.
 */
export function getCurriculumCatalog(): CurriculumCatalog {
  if (catalog) return catalog;
  const env = getServerEnv();
  const options = { includeUnreviewed: env.appEnv !== "production" };
  catalog =
    env.curriculumSource === "firestore"
      ? refreshingCatalog(
          async () =>
            catalogFromSource(await firestoreCurriculumSource(), options),
          curriculumRefreshMs,
        )
      : catalogFromSource(fileCurriculumSource(), options);
  return catalog;
}
