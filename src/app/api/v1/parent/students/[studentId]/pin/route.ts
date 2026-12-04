import type { NextRequest } from "next/server";

import { getStudentRoutes } from "@/infrastructure/auth";

export async function PUT(
  request: NextRequest,
  { params }: RouteContext<"/api/v1/parent/students/[studentId]/pin">,
) {
  const { studentId } = await params;
  return getStudentRoutes().resetPin(request, studentId);
}
