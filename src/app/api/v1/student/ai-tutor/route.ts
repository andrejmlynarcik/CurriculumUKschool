import type { NextRequest } from "next/server";

import { getAiTutorRoutes } from "@/infrastructure/ai";

export async function PUT(request: NextRequest) {
  return getAiTutorRoutes().studentAgreement(request);
}
