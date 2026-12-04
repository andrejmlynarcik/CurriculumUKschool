import "server-only";

import { getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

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

  throw new Error(
    "Firebase is only configured for the local emulators so far. " +
      "Set FIREBASE_USE_EMULATORS=true. Real projects are configured in M1 task 15.",
  );
}

export function getAdminFirestore(): Firestore {
  return getFirestore(getFirebaseAdminApp());
}

export function getAdminAuth(): Auth {
  return getAuth(getFirebaseAdminApp());
}
