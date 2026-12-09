import type { PracticeAttempt } from "@/modules/assessment/progress";
import type { CurriculumCatalog } from "@/modules/curriculum/catalog";
import { dayOf } from "@/modules/gamification/achievements";

/** One marked answer, described for a parent. */
export interface HistoryEntry {
  at: Date;
  questionId: string;
  /** The question as it reads now; null if it is no longer in use. */
  prompt: string | null;
  topicName: string | null;
  objectiveStatement: string | null;
  result: PracticeAttempt["result"];
  support: PracticeAttempt["support"];
}

/** The answers given on one London calendar day, newest first. */
export interface HistoryDay {
  /** "2026-12-08" */
  day: string;
  answered: number;
  correct: number;
  /** Correct with no hints and no worked example. */
  correctOnOwn: number;
  entries: HistoryEntry[];
}

export interface AssessmentHistory {
  days: HistoryDay[];
  /** How many answers there are in all, shown or not. */
  totalAnswers: number;
  /** How many answers are shown in `days`. */
  shownAnswers: number;
}

export interface QuestionDetails {
  prompt: string;
  topicName: string;
  objectiveStatement: string;
}

/** The `limit` most recent attempts, newest first. */
export function recentAttempts(
  attempts: readonly PracticeAttempt[],
  limit: number,
): PracticeAttempt[] {
  return [...attempts]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, limit);
}

/**
 * The most recent marked answers, newest first, grouped by day
 * (PRD section 11: "Review assessment performance"). Day totals count
 * every answer that day, even ones beyond `limit`.
 */
export function buildAssessmentHistory(
  attempts: readonly PracticeAttempt[],
  details: ReadonlyMap<string, QuestionDetails>,
  limit: number,
): AssessmentHistory {
  const newestFirst = recentAttempts(attempts, attempts.length);
  const shown = newestFirst.slice(0, limit);
  const shownDays = new Set(shown.map((attempt) => dayOf(attempt.at)));

  const days = new Map<string, HistoryDay>();
  for (const attempt of newestFirst) {
    const day = dayOf(attempt.at);
    if (!shownDays.has(day)) continue;
    let entry = days.get(day);
    if (!entry) {
      entry = { day, answered: 0, correct: 0, correctOnOwn: 0, entries: [] };
      days.set(day, entry);
    }
    entry.answered += 1;
    if (attempt.result === "correct") {
      entry.correct += 1;
      if (attempt.support === "independent") entry.correctOnOwn += 1;
    }
  }
  for (const attempt of shown) {
    const known = details.get(attempt.questionId);
    days.get(dayOf(attempt.at))?.entries.push({
      at: attempt.at,
      questionId: attempt.questionId,
      prompt: known?.prompt ?? null,
      topicName: known?.topicName ?? null,
      objectiveStatement: known?.objectiveStatement ?? null,
      result: attempt.result,
      support: attempt.support,
    });
  }

  return {
    days: [...days.values()],
    totalAnswers: attempts.length,
    shownAnswers: shown.length,
  };
}

/**
 * The prompt, topic and objective of every catalogued question in
 * `questionIds`. Questions no longer catalogued are left out.
 */
export async function loadQuestionDetails(
  catalog: CurriculumCatalog,
  questionIds: Iterable<string>,
): Promise<Map<string, QuestionDetails>> {
  const wanted = new Set(questionIds);
  const details = new Map<string, QuestionDetails>();
  if (wanted.size === 0) return details;

  const objectives = new Map<
    string,
    { statement: string; topicName: string }
  >();
  for (const subject of await catalog.listSubjects()) {
    for (const topic of subject.topics) {
      for (const lesson of topic.lessons) {
        for (const objective of lesson.objectives) {
          if (!objectives.has(objective.id)) {
            objectives.set(objective.id, {
              statement: objective.statement,
              topicName: topic.name,
            });
          }
        }
      }
    }
  }

  await Promise.all(
    [...wanted].map(async (questionId) => {
      const question = await catalog.getQuestion(questionId);
      const objective = question && objectives.get(question.objectiveId);
      if (!question || !objective) return;
      details.set(questionId, {
        prompt: question.prompt,
        topicName: objective.topicName,
        objectiveStatement: objective.statement,
      });
    }),
  );
  return details;
}
