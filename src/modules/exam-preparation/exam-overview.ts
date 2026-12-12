import type {
  ObjectiveForReadiness,
  ReadinessLevel,
  TopicReadiness,
} from "@/modules/adaptive-learning/exam-readiness";
import { readinessLevels } from "@/modules/adaptive-learning/exam-readiness";

import {
  daysBetween,
  isUpcoming,
  type ExamAuthorRole,
  type ExamSchedule,
} from "./exams";

/** An exam as students and parents see it (ADR-017). */
export interface ExamView {
  id: string;
  name: string | null;
  subjectId: string;
  subjectName: string;
  date: string;
  /** Days from today; negative once the date has passed. */
  daysLeft: number;
  topics: { topicId: string; topicName: string; level: ReadinessLevel }[];
  /** The least ready of its topics (ADR-016). */
  level: ReadinessLevel;
  addedBy: ExamAuthorRole;
  /** Added by this student, so they may change it while allowed. */
  addedByStudent: boolean;
}

export interface ExamOverview {
  upcoming: ExamView[];
  /** More than 7 days past: shown to parents only. */
  past: ExamView[];
}

const rank = (level: ReadinessLevel) => readinessLevels.indexOf(level);

/**
 * Each exam with days left and the readiness of its topics, soonest
 * first. Topics no longer in the catalogue are left out.
 */
export function examOverview(
  exams: readonly ExamSchedule[],
  readiness: readonly TopicReadiness<ObjectiveForReadiness>[],
  subjects: readonly {
    id: string;
    name: string;
    topics: readonly { id: string; name: string }[];
  }[],
  today: string,
): ExamOverview {
  const upcoming: ExamView[] = [];
  const past: ExamView[] = [];
  for (const exam of exams) {
    const subject = subjects.find((s) => s.id === exam.subjectId);
    const topics = exam.topicIds.flatMap((topicId) => {
      const topic = subject?.topics.find((t) => t.id === topicId);
      if (!topic) return [];
      const ready = readiness.find(
        (r) => r.subjectId === exam.subjectId && r.topicId === topicId,
      );
      return [
        {
          topicId,
          topicName: topic.name,
          level: ready?.level ?? ("not_started" as const),
        },
      ];
    });
    const level = topics.reduce<ReadinessLevel>(
      (lowest, topic) =>
        rank(topic.level) < rank(lowest) ? topic.level : lowest,
      "ready",
    );
    const view: ExamView = {
      id: exam.id,
      name: exam.name,
      subjectId: exam.subjectId,
      subjectName: subject?.name ?? exam.subjectId,
      date: exam.date,
      daysLeft: daysBetween(today, exam.date),
      topics,
      level: topics.length > 0 ? level : "not_started",
      addedBy: exam.createdBy.role,
      addedByStudent:
        exam.createdBy.role === "student" &&
        exam.createdBy.uid === exam.studentId,
    };
    (isUpcoming(exam, today) ? upcoming : past).push(view);
  }
  // Most recent first for past exams.
  past.reverse();
  return { upcoming, past };
}

/** "today", "tomorrow", "in 5 days", "2 days ago". */
export function daysLeftText(daysLeft: number): string {
  if (daysLeft === 0) return "today";
  if (daysLeft === 1) return "tomorrow";
  if (daysLeft === -1) return "yesterday";
  return daysLeft > 0 ? `in ${daysLeft} days` : `${-daysLeft} days ago`;
}
