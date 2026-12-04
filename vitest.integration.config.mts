import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Tests that need the Firebase Emulators. Run with `npm run test:emulators`,
// which starts the emulators, runs these tests and stops them.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      "server-only": fileURLToPath(
        new URL("./tests/stubs/server-only.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    fileParallelism: false,
    restoreMocks: true,
  },
});
