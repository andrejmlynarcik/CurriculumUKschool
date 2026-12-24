import type { NextRequest } from "next/server";

import { getAdminRoutes } from "@/infrastructure/auth";

export function PUT(request: NextRequest) {
  return getAdminRoutes().recordCheck(request);
}

export function DELETE(request: NextRequest) {
  return getAdminRoutes().remove(request);
}
