import { existsSync } from "node:fs";

import { cert, initializeApp } from "firebase-admin/app";
import { initializeFirestore, type Firestore } from "firebase-admin/firestore";

import { fileCurriculumSource } from "@/infrastructure/curriculum/catalog";
import { createFirestoreCurriculumStore } from "@/infrastructure/curriculum/firestore-store";
import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import { importCurriculum } from "@/modules/curriculum/import";
import { parseServiceAccount } from "@/shared/config/server-env";

const usage = `Usage: npm run curriculum:import -- [--dry-run] [--project <id>]

Validates the curriculum folder and imports new items and versions into
Firestore (ADR-002). Nothing is written if any item would change an
already-imported version.

  --dry-run       Show what would be imported; write nothing.
  --project <id>  Required to write to a real Firebase project: must match
                  the project of FIREBASE_SERVICE_ACCOUNT_KEY.

Settings (from the environment, or .env.local if it exists):
  FIREBASE_USE_EMULATORS=true      import into the local emulators, or
  FIREBASE_SERVICE_ACCOUNT_KEY=…   a service account key (JSON or base64)
                                   for the real (test) project.`;

interface Target {
  name: string;
  projectId?: string;
  db: () => Firestore;
}

/** The emulators, or the project the service account key belongs to. */
function chooseTarget(): Target | string {
  if (process.env.FIREBASE_USE_EMULATORS === "true") {
    return { name: "the Firebase Emulators", db: getAdminFirestore };
  }
  const key = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!key) {
    return "Set FIREBASE_SERVICE_ACCOUNT_KEY (or FIREBASE_USE_EMULATORS=true). See docs/ENVIRONMENTS.md section 11.";
  }
  const account = parseServiceAccount(key);
  if (!account) {
    return "FIREBASE_SERVICE_ACCOUNT_KEY is not a service account key (JSON or base64 JSON).";
  }
  const projectId = account.project_id;
  return {
    name: `Firebase project ${projectId}`,
    projectId,
    db: () =>
      initializeFirestore(
        initializeApp({
          projectId,
          credential: cert({
            projectId,
            clientEmail: account.client_email,
            privateKey: account.private_key,
          }),
        }),
        { preferRest: true },
      ),
  };
}

export async function main(args: readonly string[]): Promise<number> {
  if (args.includes("--help")) {
    console.log(usage);
    return 0;
  }
  const dryRun = args.includes("--dry-run");
  const projectIndex = args.indexOf("--project");
  const confirmedProject =
    projectIndex === -1 ? undefined : args[projectIndex + 1]?.trim();

  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const target = chooseTarget();
  if (typeof target === "string") {
    console.error(target);
    return 1;
  }
  if (target.projectId && !dryRun && confirmedProject !== target.projectId) {
    console.error(
      `Refusing to write to ${target.name}: confirm with --project ${target.projectId}.`,
    );
    return 1;
  }

  console.log(
    `Importing curriculum into ${target.name}${dryRun ? " (dry run)" : ""}…`,
  );
  try {
    const plan = await importCurriculum(
      fileCurriculumSource(),
      createFirestoreCurriculumStore(target.db()),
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
    // Messages name items and problems only, never the key.
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
