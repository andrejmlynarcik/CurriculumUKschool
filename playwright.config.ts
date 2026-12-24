import { defineConfig, devices } from "@playwright/test";

const port = 3100;
const baseURL = `http://localhost:${port}`;

/**
 * Browser tests against a production build of the app, connected to the
 * Firebase emulators. Run with `npm run test:e2e`, which starts them.
 */
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    // The app serves the curriculum imported into the Firestore emulator,
    // as a deployment does (ADR-002). Vercel's runtime cannot require()
    // ES modules, so the test server must not either: a dependency that
    // needs it fails here, not live.
    command: `npm run curriculum:import && npm run build && NODE_OPTIONS=--no-experimental-require-module npm run start -- -p ${port}`,
    url: baseURL,
    timeout: 240_000,
    reuseExistingServer: false,
    env: {
      FIREBASE_USE_EMULATORS: "true",
      CURRICULUM_SOURCE: "firestore",
      ADMIN_EMAIL: "admin@example.test",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
