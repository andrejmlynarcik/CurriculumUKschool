import {
  masteryLevels,
  type MasteryLevel,
} from "@/modules/adaptive-learning/mastery";

/** One subject's progress, for a parent's overview (M5). */
export interface SubjectSummary {
  subjectId: string;
  subjectName: string;
  /** Objectives with practice questions. */
  objectives: number;
  /** Objectives with at least one answer. */
  started: number;
  /** Objectives at Confident or above. */
  confidentOrAbove: number;
}

export interface StudentSummary {
  subjects: SubjectSummary[];
  gaps: number;
  revisionDue: number;
  lastPractisedAt: Date | null;
  /** The most important suggested step, if any (ADR-015). */
  nextStep: string | null;
}

const rank = (level: MasteryLevel) => masteryLevels.indexOf(level);

/**
 * A short summary of one student, built from the same overview as the
 * student's page, so the two always agree.
 */
export function summariseStudent(overview: {
  mastery: readonly {
    subjectId: string;
    subjectName: string;
    level: MasteryLevel;
    lastPractisedAt: Date | null;
  }[];
  gaps: readonly unknown[];
  revision: readonly { revision: { due: boolean } }[];
  recommendations: readonly { action: string }[];
}): StudentSummary {
  const subjects = new Map<string, SubjectSummary>();
  let lastPractisedAt: Date | null = null;
  for (const row of overview.mastery) {
    let subject = subjects.get(row.subjectId);
    if (!subject) {
      subject = {
        subjectId: row.subjectId,
        subjectName: row.subjectName,
        objectives: 0,
        started: 0,
        confidentOrAbove: 0,
      };
      subjects.set(row.subjectId, subject);
    }
    subject.objectives += 1;
    if (row.lastPractisedAt) {
      subject.started += 1;
      if (!lastPractisedAt || row.lastPractisedAt > lastPractisedAt) {
        lastPractisedAt = row.lastPractisedAt;
      }
    }
    if (rank(row.level) >= rank("confident")) subject.confidentOrAbove += 1;
  }

  return {
    subjects: [...subjects.values()],
    gaps: overview.gaps.length,
    revisionDue: overview.revision.filter((row) => row.revision.due).length,
    lastPractisedAt,
    nextStep: overview.recommendations[0]?.action ?? null,
  };
}
