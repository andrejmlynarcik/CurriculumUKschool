import type { NextRequest } from "next/server";

import { getAiTutorRoutes } from "@/infrastructure/ai";

export async function PUT(
  request: NextRequest,
  { params }: RouteContext<"/api/v1/parent/students/[studentId]/ai-tutor">,
) {
  const { studentId } = await params;
  return getAiTutorRoutes().parentSwitch(request, studentId);
}
