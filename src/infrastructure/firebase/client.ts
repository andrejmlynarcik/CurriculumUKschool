import { getApp, getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";

import type { PublicFirebaseConfig } from "./public-config";

/** Browser Firebase Auth. Signs in users; never writes data (ADR-006). */
export function getClientAuth(config: PublicFirebaseConfig): Auth {
  const app = getApps().length
    ? getApp()
    : initializeApp({
        apiKey: config.apiKey,
        projectId: config.projectId,
        authDomain: config.authDomain,
      });
  const auth = getAuth(app);
  if (config.authEmulatorUrl && !auth.emulatorConfig) {
    connectAuthEmulator(auth, config.authEmulatorUrl, {
      disableWarnings: true,
    });
  }
  return auth;
}
