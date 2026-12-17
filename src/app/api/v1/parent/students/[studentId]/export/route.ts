import type { NextRequest } from "next/server";

import { getStudentRoutes } from "@/infrastructure/auth";

export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/v1/parent/students/[studentId]/export">,
) {
  const { studentId } = await params;
  return getStudentRoutes().exportStudent(request, studentId);
}
