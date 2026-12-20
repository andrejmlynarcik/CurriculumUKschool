import type { NextRequest } from "next/server";

import { getStudentRoutes } from "@/infrastructure/auth";

export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/api/v1/parent/students/[studentId]/keep">,
) {
  const { studentId } = await params;
  return getStudentRoutes().keepStudent(request, studentId);
}
