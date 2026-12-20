// Runs scripts/student-retention-job.ts outside Next.js (ADR-021).
import { fileURLToPath } from "node:url";

import { createJiti } from "jiti";

const root = fileURLToPath(new URL("..", import.meta.url));
const jiti = createJiti(import.meta.url, {
  alias: {
    "@": `${root}src`,
    // Throws outside a React Server Components build; this is server code.
    "server-only": `${root}tests/stubs/server-only.ts`,
  },
});

const { main } = await jiti.import("./student-retention-job.ts");
process.exitCode = await main(process.argv.slice(2));
