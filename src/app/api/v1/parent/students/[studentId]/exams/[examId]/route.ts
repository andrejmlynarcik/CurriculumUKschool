import type { NextRequest } from "next/server";

import { getExamRoutes } from "@/infrastructure/exams";

type Context =
  RouteContext<"/api/v1/parent/students/[studentId]/exams/[examId]">;

export async function PATCH(request: NextRequest, { params }: Context) {
  const { studentId, examId } = await params;
  return getExamRoutes().parentChange(request, studentId, examId);
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const { studentId, examId } = await params;
  return getExamRoutes().parentRemove(request, studentId, examId);
}
