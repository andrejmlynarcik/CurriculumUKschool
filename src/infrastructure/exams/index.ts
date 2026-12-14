import "server-only";

import { getAuthGateway, rateLimitOptions } from "@/infrastructure/auth";
import { getCurriculumCatalog } from "@/infrastructure/curriculum/catalog";
import {
  getAssessments,
  getExamSchedules,
  getIdentityRepositories,
  getPracticeProgress,
} from "@/infrastructure/repositories";

import { createAssessmentRoutes } from "./assessment-routes";
import { createExamRoutes } from "./exam-routes";

export function getExamRoutes() {
  return createExamRoutes({
    ...rateLimitOptions(),
    gateway: getAuthGateway,
    links: () => getIdentityRepositories().parentStudentLinks,
    exams: getExamSchedules,
    catalog: getCurriculumCatalog,
  });
}

export function getAssessmentRoutes() {
  return createAssessmentRoutes({
    ...rateLimitOptions(),
    gateway: getAuthGateway,
    assessments: getAssessments,
    exams: getExamSchedules,
    progress: getPracticeProgress,
    catalog: getCurriculumCatalog,
  });
}
