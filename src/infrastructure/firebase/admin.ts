import "server-only";

import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import {
  getFirestore,
  initializeFirestore,
  type Firestore,
} from "firebase-admin/firestore";

import { getServerEnv } from "@/infrastructure/config/server-env";

const emulatorHosts = {
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
} as const;

/** Firebase Admin SDK, used only on the server (ADR-006: all writes). */
export function getFirebaseAdminApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  const env = getServerEnv();

  if (env.firebaseUseEmulators) {
    // The Admin SDK talks to the emulators when these variables are set.
    for (const [name, host] of Object.entries(emulatorHosts)) {
      process.env[name] ??= host;
    }
    // No Google Cloud credentials exist locally: skip the metadata lookup.
    process.env.METADATA_SERVER_DETECTION ??= "none";
    return initializeApp({ projectId: env.firebaseProjectId });
  }

  const project = env.firebaseProject;
  if (project) {
    // A non-production project (ADR-009, M1 task 15). The service
    // account also signs student custom tokens.
    return initializeApp({
      projectId: project.projectId,
      credential: cert({
        projectId: project.projectId,
        clientEmail: project.serviceAccount.clientEmail,
        privateKey: project.serviceAccount.privateKey,
      }),
    });
  }

  throw new Error(
    "Firebase is not configured. Set FIREBASE_USE_EMULATORS=true, or " +
      "configure a test project (docs/ENVIRONMENTS.md).",
  );
}

/** Whether a Firebase backend (emulators or a test project) is set up. */
export function isFirebaseConfigured(): boolean {
  const env = getServerEnv();
  return env.firebaseUseEmulators || env.firebaseProject !== undefined;
}

let firestore: Firestore | undefined;

export function getAdminFirestore(): Firestore {
  if (firestore) return firestore;
  const app = getFirebaseAdminApp();
  const created = getServerEnv().firebaseUseEmulators
    ? getFirestore(app)
    : // REST instead of gRPC for a real project: a much faster first
      // request on a server that has just started (Vercel functions).
      // The emulators only speak gRPC to the Admin SDK.
      initializeFirestore(app, { preferRest: true });
  firestore = created;
  return created;
}

export function getAdminAuth(): Auth {
  return getAuth(getFirebaseAdminApp());
}
