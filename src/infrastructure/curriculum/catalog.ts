import "server-only";
import path from "node:path";

import { getServerEnv } from "@/infrastructure/config/server-env";
import {
  buildCatalog,
  staticCatalog,
  type CurriculumCatalog,
} from "@/modules/curriculum/catalog";
import {
  formatCurriculumErrors,
  validateCurriculum,
} from "@/modules/curriculum/validate";

import { curriculumFileExists, readCurriculumFiles } from "./file-source";

/** Authoring copy of the curriculum, shipped with the app (ADR-002). */
export const curriculumRoot = path.join(process.cwd(), "curriculum");

let catalog: CurriculumCatalog | undefined;

/**
 * The curriculum catalog, read from the Git copy until content is
 * imported into Firestore (M2). Invalid content is never served.
 */
export function getCurriculumCatalog(): CurriculumCatalog {
  if (catalog) return catalog;
  const report = validateCurriculum(readCurriculumFiles(curriculumRoot), {
    fileExists: curriculumFileExists(curriculumRoot),
  });
  if (report.errors.length > 0) {
    throw new Error(
      `Curriculum content is invalid:\n${formatCurriculumErrors(report.errors)}`,
    );
  }
  catalog = staticCatalog(
    buildCatalog(report.content, {
      includeUnreviewed: getServerEnv().appEnv !== "production",
    }),
  );
  return catalog;
}
