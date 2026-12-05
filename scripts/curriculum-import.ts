import { existsSync } from "node:fs";

import { getServerEnv } from "@/infrastructure/config/server-env";
import { fileCurriculumSource } from "@/infrastructure/curriculum/catalog";
import { createFirestoreCurriculumStore } from "@/infrastructure/curriculum/firestore-store";
import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import {
  CurriculumImportError,
  importCurriculum,
} from "@/modules/curriculum/import";

const usage = `Usage: npm run curriculum:import -- [--dry-run] [--project <id>]

Validates the curriculum folder and imports new items and versions into
Firestore (ADR-002). Nothing is written if any item would change an
already-imported version.

  --dry-run       Show what would be imported; write nothing.
  --project <id>  Required to write to a real Firebase project: must match
                  FIREBASE_PROJECT_ID. Not needed for the emulators.

Settings come from the environment, or from .env.local if it exists.`;

export async function main(args: readonly string[]): Promise<number> {
  if (args.includes("--help")) {
    console.log(usage);
    return 0;
  }
  const dryRun = args.includes("--dry-run");
  const projectIndex = args.indexOf("--project");
  const confirmedProject =
    projectIndex === -1 ? undefined : args[projectIndex + 1];

  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const env = getServerEnv();
  const target = env.firebaseUseEmulators
    ? `the Firebase Emulators (${env.firebaseProjectId})`
    : `Firebase project ${env.firebaseProjectId ?? "(none)"}`;

  if (!env.firebaseUseEmulators && !dryRun) {
    if (!env.firebaseProject) {
      console.error("Firebase is not configured (docs/ENVIRONMENTS.md).");
      return 1;
    }
    if (confirmedProject !== env.firebaseProject.projectId) {
      console.error(
        `Refusing to write to ${target} without --project ${env.firebaseProject.projectId}.`,
      );
      return 1;
    }
  }

  console.log(
    `Importing curriculum into ${target}${dryRun ? " (dry run)" : ""}…`,
  );
  try {
    const plan = await importCurriculum(
      fileCurriculumSource(),
      createFirestoreCurriculumStore(getAdminFirestore()),
      { dryRun, now: new Date() },
    );
    for (const item of plan.write) {
      console.log(
        `  ${dryRun ? "would import" : "imported"} ${item.kind} ${item.id} v${item.version}`,
      );
    }
    for (const item of plan.notInSource) {
      console.log(`  kept (not in the curriculum folder): ${item}`);
    }
    console.log(
      `${plan.write.length} ${dryRun ? "to import" : "imported"}, ${plan.unchanged} unchanged.`,
    );
    return 0;
  } catch (error) {
    if (error instanceof CurriculumImportError || error instanceof Error) {
      console.error(error.message);
      return 1;
    }
    throw error;
  }
}
