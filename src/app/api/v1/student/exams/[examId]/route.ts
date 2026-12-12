import type { NextRequest } from "next/server";

import { getExamRoutes } from "@/infrastructure/exams";

type Context = RouteContext<"/api/v1/student/exams/[examId]">;

export async function PATCH(request: NextRequest, { params }: Context) {
  const { examId } = await params;
  return getExamRoutes().studentChange(request, examId);
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const { examId } = await params;
  return getExamRoutes().studentRemove(request, examId);
}
