import type { NextRequest } from "next/server";

import { getExamRoutes } from "@/infrastructure/exams";

export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/v1/parent/students/[studentId]/exams">,
) {
  const { studentId } = await params;
  return getExamRoutes().parentAdd(request, studentId);
}
