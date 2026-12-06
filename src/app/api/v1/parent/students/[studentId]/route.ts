import type { NextRequest } from "next/server";

import { getStudentRoutes } from "@/infrastructure/auth";

export async function DELETE(
  request: NextRequest,
  { params }: RouteContext<"/api/v1/parent/students/[studentId]">,
) {
  const { studentId } = await params;
  return getStudentRoutes().deleteStudent(request, studentId);
}
