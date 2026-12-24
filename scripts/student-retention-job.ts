import { existsSync } from "node:fs";

import { cert, initializeApp } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { initializeFirestore, type Firestore } from "firebase-admin/firestore";

import { createFirebaseAuthGateway } from "@/infrastructure/auth/firebase-auth-gateway";
import { studentDataErasers } from "@/infrastructure/auth/student-data";
import {
  getAdminAuth,
  getAdminFirestore,
} from "@/infrastructure/firebase/admin";
import { createFirestoreAiTutorSettings } from "@/infrastructure/repositories/firestore-ai-tutor-settings";
import { createFirestoreAiUsage } from "@/infrastructure/repositories/firestore-ai-usage";
import { deleteExpiredRecords } from "@/infrastructure/repositories/expired-records";
import { createFirestoreAssessments } from "@/infrastructure/repositories/firestore-assessments";
import { createFirestoreExamSchedules } from "@/infrastructure/repositories/firestore-exams";
import { createFirestoreFamilies } from "@/infrastructure/repositories/firestore-families";
import { createFirestoreIdentityRepositories } from "@/infrastructure/repositories/firestore-identity";
import { createFirestorePracticeProgress } from "@/infrastructure/repositories/firestore-progress";
import { createFirestoreTermsAcceptances } from "@/infrastructure/repositories/firestore-terms-acceptances";
import { deleteUnusedFamilies } from "@/modules/identity/families";
import { deleteInactiveStudents } from "@/modules/identity/student-accounts";
import { parseServiceAccount } from "@/shared/config/server-env";

const usage = `Usage: npm run student:retention -- [--dry-run] [--project <id>]

Deletes every student who has not signed in for 12 months, with all
their data, as when a parent deletes them (ADR-021). Then deletes
invitations and unchecked parent accounts unused for 90 days (ADR-028),
and expired rate-limit and AI-usage records. Run daily by the "Student
retention" GitHub workflow.

  --dry-run       Count the students and records due; delete nothing.
  --project <id>  Required to delete in a real Firebase project: must
                  match the project of FIREBASE_SERVICE_ACCOUNT_KEY.

Settings (from the environment, or .env.local if it exists):
  FIREBASE_USE_EMULATORS=true      use the local emulators, or
  FIREBASE_SERVICE_ACCOUNT_KEY=…   a service account key (JSON or base64).`;

interface Target {
  name: string;
  projectId?: string;
  connect: () => { db: Firestore; auth: Auth };
}

function chooseTarget(): Target | string {
  if (process.env.FIREBASE_USE_EMULATORS === "true") {
    return {
      name: "the Firebase Emulators",
      connect: () => ({ db: getAdminFirestore(), auth: getAdminAuth() }),
    };
  }
  const key = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!key) {
    return "Set FIREBASE_SERVICE_ACCOUNT_KEY (or FIREBASE_USE_EMULATORS=true). See docs/ENVIRONMENTS.md section 12.";
  }
  const account = parseServiceAccount(key);
  if (!account) {
    return "FIREBASE_SERVICE_ACCOUNT_KEY is not a service account key (JSON or base64 JSON).";
  }
  const projectId = account.project_id;
  return {
    name: `Firebase project ${projectId}`,
    projectId,
    connect: () => {
      const app = initializeApp({
        projectId,
        credential: cert({
          projectId,
          clientEmail: account.client_email,
          privateKey: account.private_key,
        }),
      });
      return {
        db: initializeFirestore(app, { preferRest: true }),
        auth: getAuth(app),
      };
    },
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
      `Refusing to delete in ${target.name}: confirm with --project ${target.projectId}.`,
    );
    return 1;
  }

  console.log(
    `Deleting students inactive for 12 months in ${target.name}${dryRun ? " (dry run)" : ""}…`,
  );
  try {
    const { db, auth } = target.connect();
    const { due, deleted } = await deleteInactiveStudents(
      {
        repos: createFirestoreIdentityRepositories(db),
        gateway: createFirebaseAuthGateway(auth),
        eraseStudentData: studentDataErasers({
          practice: () => createFirestorePracticeProgress(db),
          exams: () => createFirestoreExamSchedules(db),
          assessments: () => createFirestoreAssessments(db),
          aiUsage: () => createFirestoreAiUsage(db),
          aiTutorSettings: () => createFirestoreAiTutorSettings(db),
        }),
      },
      { dryRun },
    );
    // Counts only: no names, usernames or IDs in the log.
    console.log(
      dryRun
        ? `${due} student(s) due for deletion; nothing deleted.`
        : `${deleted} student(s) deleted (${due} found due).`,
    );
    const unused = await deleteUnusedFamilies(
      {
        families: createFirestoreFamilies(db),
        gateway: createFirebaseAuthGateway(auth),
        links: createFirestoreIdentityRepositories(db).parentStudentLinks,
        eraseParentData: [
          (uid) => createFirestoreTermsAcceptances(db).deleteForParent(uid),
        ],
        now: new Date(),
      },
      { dryRun },
    );
    console.log(
      `${unused.invitations} unused invitation(s) and ${unused.accounts} unused adult account(s) ${dryRun ? "due for deletion; nothing deleted" : "deleted"}.`,
    );
    const expired = await deleteExpiredRecords(db, new Date(), { dryRun });
    const total = expired.found.rateLimits + expired.found.aiUsage;
    console.log(
      dryRun
        ? `${total} expired record(s) due for deletion (${expired.found.rateLimits} rate-limit, ${expired.found.aiUsage} AI usage); nothing deleted.`
        : `${expired.deleted} expired record(s) deleted (${expired.found.rateLimits} rate-limit, ${expired.found.aiUsage} AI usage).`,
    );
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
