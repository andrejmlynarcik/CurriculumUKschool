import "server-only";

import { getServerEnv } from "@/infrastructure/config/server-env";

/**
 * Firebase settings the browser needs. These are identifiers, not secrets:
 * access is enforced by security rules and server-side checks.
 * Passed to client components as props, so no NEXT_PUBLIC_ variables.
 */
export interface PublicFirebaseConfig {
  apiKey: string;
  projectId: string;
  authDomain: string;
  /** Set only when using the local emulators. */
  authEmulatorUrl?: string;
  firestoreEmulatorHost?: string;
}

/** Null until a real Firebase project is configured (M1 task 15). */
export function getPublicFirebaseConfig(): PublicFirebaseConfig | null {
  const env = getServerEnv();
  if (!env.firebaseUseEmulators || !env.firebaseProjectId) return null;
  return {
    apiKey: "demo-api-key",
    projectId: env.firebaseProjectId,
    authDomain: `${env.firebaseProjectId}.firebaseapp.com`,
    authEmulatorUrl: "http://127.0.0.1:9099",
    firestoreEmulatorHost: "127.0.0.1:8080",
  };
}
