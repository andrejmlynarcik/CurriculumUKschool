import { getApp, getApps, initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  connectAuthEmulator,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from "firebase/auth";

import type { PublicFirebaseConfig } from "./public-config";

/**
 * Browser Firebase Auth. Signs in users; never writes data (ADR-006).
 *
 * Started with `initializeAuth`, not `getAuth`, which on phones also loads
 * a Google script for pop-up sign-in. This app has no pop-up sign-in, and
 * the security policy allows no other site's scripts. The persistence list
 * is the one `getAuth` uses.
 */
export function getClientAuth(config: PublicFirebaseConfig): Auth {
  if (getApps().length) return getAuth(getApp());
  const app = initializeApp({
    apiKey: config.apiKey,
    projectId: config.projectId,
    authDomain: config.authDomain,
  });
  const auth = initializeAuth(app, {
    persistence: [
      indexedDBLocalPersistence,
      browserLocalPersistence,
      browserSessionPersistence,
    ],
  });
  if (config.authEmulatorUrl) {
    connectAuthEmulator(auth, config.authEmulatorUrl, {
      disableWarnings: true,
    });
  }
  return auth;
}
