import type { NextRequest } from "next/server";

import { getExamRoutes } from "@/infrastructure/exams";

export async function PUT(request: NextRequest) {
  return getExamRoutes().studentExtraTime(request);
}
