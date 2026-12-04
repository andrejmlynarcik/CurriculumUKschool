import type { NextConfig } from "next";

import { parseServerEnv } from "./src/shared/config/server-env";

// Fail the build (locally, in CI and on Vercel) when configuration is
// invalid, so a misconfigured deployment never goes live.
parseServerEnv(process.env);

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Curriculum content is read at run time from the Git copy (ADR-002)
  // until it is imported into Firestore; ship it with student pages.
  outputFileTracingIncludes: {
    "/student/**": ["./curriculum/**/*"],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
