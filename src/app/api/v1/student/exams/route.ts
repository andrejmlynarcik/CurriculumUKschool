import type { NextRequest } from "next/server";

import { getExamRoutes } from "@/infrastructure/exams";

export async function POST(request: NextRequest) {
  return getExamRoutes().studentAdd(request);
}
