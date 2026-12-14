/**
 * Parent revision insights (M7 step 4, ADR-016): readiness against each
 * upcoming exam, with days left, the topics still to work on, the
 * latest mock exam score and one suggestion. Deterministic and computed
 * when read; nothing is stored.
 */
import {
  readinessLevels,
  type ObjectiveForReadiness,
  type ReadinessLevel,
  type TopicReadiness,
} from "@/modules/adaptive-learning/exam-readiness";

import type { ExamView } from "./exam-overview";

export const revisionInsightRules = {
  /** An exam this many days away or fewer is "soon". */
  soonDays: 7,
  /** Objectives listed per topic that is not ready. */
  objectivesPerTopic: 3,
} as const;

/** A finished mock exam, as the insights need it. */
export interface MockExamScore {
  examId: string;
  finishedAt: Date;
  correct: number;
  questions: number;
}

export type InsightSuggestion =
  | { kind: "start_topic"; topicName: string }
  | { kind: "revise_topic"; topicName: string }
  | { kind: "take_mock_exam" }
  | { kind: "keep_revising" };

export interface RevisionInsight {
  examId: string;
  title: string;
  date: string;
  daysLeft: number;
  soon: boolean;
  /** The least ready of its topics. */
  level: ReadinessLevel;
  topics: number;
  readyTopics: number;
  /** Least ready first, then in the exam's order. */
  notReady: {
    topicId: string;
    topicName: string;
    level: ReadinessLevel;
    /** Objective statements to work on first (ADR-016). */
    workOn: string[];
  }[];
  latestMock: MockExamScore | null;
  suggestion: InsightSuggestion;
}

const rank = (level: ReadinessLevel) => readinessLevels.indexOf(level);

export const examTitle = (exam: Pick<ExamView, "name" | "subjectName">) =>
  exam.name ?? `${exam.subjectName} exam`;

/**
 * One insight per upcoming exam (today or later), soonest first. Exams
 * whose topics have all left the catalogue are left out.
 */
export function revisionInsights(
  upcoming: readonly ExamView[],
  readiness: readonly TopicReadiness<ObjectiveForReadiness>[],
  mockScores: readonly MockExamScore[],
): RevisionInsight[] {
  return upcoming
    .filter((exam) => exam.daysLeft >= 0 && exam.topics.length > 0)
    .map((exam) => {
      const notReady = exam.topics
        .map((topic, order) => ({ topic, order }))
        .filter(({ topic }) => topic.level !== "ready")
        .sort(
          (a, b) =>
            rank(a.topic.level) - rank(b.topic.level) || a.order - b.order,
        )
        .map(({ topic }) => {
          const ready = readiness.find(
            (r) =>
              r.subjectId === exam.subjectId && r.topicId === topic.topicId,
          );
          return {
            topicId: topic.topicId,
            topicName: topic.topicName,
            level: topic.level,
            workOn: (ready?.toWorkOn ?? [])
              .slice(0, revisionInsightRules.objectivesPerTopic)
              .map((item) => item.objective.statement),
          };
        });
      const latestMock =
        mockScores
          .filter((score) => score.examId === exam.id)
          .sort((a, b) => b.finishedAt.getTime() - a.finishedAt.getTime())[0] ??
        null;
      return {
        examId: exam.id,
        title: examTitle(exam),
        date: exam.date,
        daysLeft: exam.daysLeft,
        soon:
          exam.daysLeft <= revisionInsightRules.soonDays && notReady.length > 0,
        level: exam.level,
        topics: exam.topics.length,
        readyTopics: exam.topics.length - notReady.length,
        notReady,
        latestMock,
        suggestion: suggestionFor(notReady, latestMock),
      };
    });
}

/**
 * First match wins: a topic not started yet; else the least ready
 * topic; else, with every topic ready, a mock exam if none has been
 * taken; else keep revising as items fall due.
 */
function suggestionFor(
  notReady: RevisionInsight["notReady"],
  latestMock: MockExamScore | null,
): InsightSuggestion {
  const first = notReady[0];
  if (first) {
    return first.level === "not_started"
      ? { kind: "start_topic", topicName: first.topicName }
      : { kind: "revise_topic", topicName: first.topicName };
  }
  return latestMock ? { kind: "keep_revising" } : { kind: "take_mock_exam" };
}

/** The suggestion in words for a parent. */
export function suggestionText(
  suggestion: InsightSuggestion,
  displayName: string,
): string {
  switch (suggestion.kind) {
    case "start_topic":
      return `${displayName} has not practised ${suggestion.topicName} yet: start there.`;
    case "revise_topic":
      return `Revise ${suggestion.topicName} first: it is the least ready topic.`;
    case "take_mock_exam":
      return `Every topic is ready. A mock exam would show how ${displayName} does under exam conditions.`;
    case "keep_revising":
      return "Every topic is ready. Keep revising as items fall due.";
  }
}

/** Finished mock exams from a list of recent assessments. */
export function mockExamScores(
  recent: readonly {
    kind: string;
    examId: string | null;
    finishedAt: Date | null;
    correct: number;
    questions: number;
  }[],
): MockExamScore[] {
  return recent.flatMap((item) =>
    item.kind === "mock_exam" && item.examId && item.finishedAt
      ? [
          {
            examId: item.examId,
            finishedAt: item.finishedAt,
            correct: item.correct,
            questions: item.questions,
          },
        ]
      : [],
  );
}
