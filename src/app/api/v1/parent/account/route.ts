import type { NextRequest } from "next/server";

import { getStudentRoutes } from "@/infrastructure/auth";

export async function DELETE(request: NextRequest) {
  return getStudentRoutes().deleteParent(request);
}
