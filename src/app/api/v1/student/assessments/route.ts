import type { NextRequest } from "next/server";

import { getAssessmentRoutes } from "@/infrastructure/exams";

export async function POST(request: NextRequest) {
  return getAssessmentRoutes().start(request);
}
