// Runs scripts/curriculum-import.ts outside Next.js (docs/CURRICULUM_FORMAT.md).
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

const { main } = await jiti.import("./curriculum-import.ts");
process.exitCode = await main(process.argv.slice(2));
