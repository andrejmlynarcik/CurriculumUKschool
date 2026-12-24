import "server-only";

import { getAdminFirestore } from "@/infrastructure/firebase/admin";
import type { AiTutorSettingsRepository } from "@/modules/ai-tutor/settings";
import type { AiUsageRepository } from "@/modules/ai-tutor/usage";
import type { PracticeProgressRepository } from "@/modules/assessment/progress";
import type { AssessmentRepository } from "@/modules/exam-preparation/assessments";
import type { ExamScheduleRepository } from "@/modules/exam-preparation/exams";
import type { FamilyRepository } from "@/modules/identity/families";
import type { IdentityRepositories } from "@/modules/identity/repositories";
import type { TermsAcceptanceRepository } from "@/modules/identity/terms";

import { createFirestoreAiTutorSettings } from "./firestore-ai-tutor-settings";
import { createFirestoreAiUsage } from "./firestore-ai-usage";
import { createFirestoreAssessments } from "./firestore-assessments";
import { createFirestoreExamSchedules } from "./firestore-exams";
import { createFirestoreFamilies } from "./firestore-families";
import { createFirestoreIdentityRepositories } from "./firestore-identity";
import { createFirestorePracticeProgress } from "./firestore-progress";
import { createFirestoreTermsAcceptances } from "./firestore-terms-acceptances";

let identity: IdentityRepositories | undefined;

/** Server-side composition root for identity persistence. */
export function getIdentityRepositories(): IdentityRepositories {
  identity ??= createFirestoreIdentityRepositories(getAdminFirestore());
  return identity;
}

let progress: PracticeProgressRepository | undefined;

/** Server-side composition root for practice evidence. */
export function getPracticeProgress(): PracticeProgressRepository {
  progress ??= createFirestorePracticeProgress(getAdminFirestore());
  return progress;
}

let exams: ExamScheduleRepository | undefined;

/** Server-side composition root for exam schedules (ADR-017). */
export function getExamSchedules(): ExamScheduleRepository {
  exams ??= createFirestoreExamSchedules(getAdminFirestore());
  return exams;
}

let assessments: AssessmentRepository | undefined;

/** Server-side composition root for timed assessments (ADR-018). */
export function getAssessments(): AssessmentRepository {
  assessments ??= createFirestoreAssessments(getAdminFirestore());
  return assessments;
}

let aiUsage: AiUsageRepository | undefined;

/** Server-side composition root for daily AI tutor counts (ADR-019). */
export function getAiUsage(): AiUsageRepository {
  aiUsage ??= createFirestoreAiUsage(getAdminFirestore());
  return aiUsage;
}

let aiTutorSettings: AiTutorSettingsRepository | undefined;

/** Server-side composition root for the parent's AI tutor switch (ADR-019). */
export function getAiTutorSettings(): AiTutorSettingsRepository {
  aiTutorSettings ??= createFirestoreAiTutorSettings(getAdminFirestore());
  return aiTutorSettings;
}

let termsAcceptances: TermsAcceptanceRepository | undefined;

/** Server-side composition root for parents' agreement to the terms. */
export function getTermsAcceptances(): TermsAcceptanceRepository {
  termsAcceptances ??= createFirestoreTermsAcceptances(getAdminFirestore());
  return termsAcceptances;
}

let families: FamilyRepository | undefined;

/** Server-side composition root for families and their checks (ADR-027). */
export function getFamilies(): FamilyRepository {
  families ??= createFirestoreFamilies(getAdminFirestore());
  return families;
}
