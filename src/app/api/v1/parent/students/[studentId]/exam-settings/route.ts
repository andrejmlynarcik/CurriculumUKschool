import type { NextRequest } from "next/server";

import { getExamRoutes } from "@/infrastructure/exams";

export async function PUT(
  request: NextRequest,
  { params }: RouteContext<"/api/v1/parent/students/[studentId]/exam-settings">,
) {
  const { studentId } = await params;
  return getExamRoutes().parentSettings(request, studentId);
}
