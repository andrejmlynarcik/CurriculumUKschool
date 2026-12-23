import type { NextRequest } from "next/server";

import { getSessionRoutes } from "@/infrastructure/auth";

export async function POST(request: NextRequest) {
  return getSessionRoutes().acceptTerms(request);
}
