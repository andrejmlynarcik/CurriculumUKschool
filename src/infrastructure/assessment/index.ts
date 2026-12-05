import "server-only";

import { getAuthGateway } from "@/infrastructure/auth";
import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import { getPracticeProgress } from "@/infrastructure/repositories";

import { createPracticeRoutes } from "./practice-routes";

export function getPracticeRoutes() {
  return createPracticeRoutes({
    gateway: getAuthGateway,
    catalog: getCurriculumCatalog,
    progress: getPracticeProgress,
  });
}
