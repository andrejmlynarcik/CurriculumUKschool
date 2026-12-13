import type { NextRequest } from "next/server";

import { getAssessmentRoutes } from "@/infrastructure/exams";

type Context =
  RouteContext<"/api/v1/student/assessments/[assessmentId]/finish">;

export async function POST(request: NextRequest, { params }: Context) {
  const { assessmentId } = await params;
  return getAssessmentRoutes().finish(request, assessmentId);
}
