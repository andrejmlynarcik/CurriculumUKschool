import type { NextRequest } from "next/server";

import { getAssessmentRoutes } from "@/infrastructure/exams";

type Context =
  RouteContext<"/api/v1/student/assessments/[assessmentId]/answers/[questionId]">;

export async function PUT(request: NextRequest, { params }: Context) {
  const { assessmentId, questionId } = await params;
  return getAssessmentRoutes().answer(request, assessmentId, questionId);
}
