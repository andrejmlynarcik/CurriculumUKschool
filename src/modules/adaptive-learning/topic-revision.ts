import type {
  ObjectiveForReadiness,
  ObjectiveToWorkOn,
  TopicReadiness,
} from "./exam-readiness";
import { orderForPractice, type OrderedQuestion } from "./practice-order";

/**
 * Topic revision (M7 step 2, ADR-016). A practice set across one topic,
 * built from rules that already exist: the objectives exam readiness
 * lists to work on first get the most questions, the topic's other
 * objectives one each as a check, and within an objective questions the
 * student has not answered on their own come first (ADR-013).
 * Deterministic; nothing is stored. Answers are recorded as ordinary
 * practice attempts.
 */
export const topicRevisionRules = {
  /** The most questions in one revision set. */
  maxQuestions: 10,
  /** Questions from each objective to work on first. */
  perFocusObjective: 3,
  /** Questions from each of the topic's other objectives. */
  perOtherObjective: 1,
};

export interface TopicRevisionSet<
  Q extends { id: string; objectiveId: string },
  T extends ObjectiveForReadiness,
> {
  /** The objectives the set starts with, and why (from readiness). */
  focus: ObjectiveToWorkOn<T>[];
  questions: OrderedQuestion<Q>[];
}

/**
 * The revision set for a topic. `questionsInTeachingOrder` are the
 * topic's practice questions (by lesson, objective, then core, apply,
 * challenge); `answeredOnOwn` are the IDs the student has answered
 * correctly without help.
 */
export function topicRevisionSet<
  Q extends { id: string; objectiveId: string },
  T extends ObjectiveForReadiness,
>(
  readiness: TopicReadiness<T>,
  questionsInTeachingOrder: readonly Q[],
  answeredOnOwn: ReadonlySet<string>,
): TopicRevisionSet<Q, T> {
  const byObjective = new Map<string, Q[]>();
  const seen = new Set<string>();
  for (const question of questionsInTeachingOrder) {
    if (seen.has(question.id)) continue;
    seen.add(question.id);
    const list = byObjective.get(question.objectiveId) ?? [];
    list.push(question);
    byObjective.set(question.objectiveId, list);
  }

  const focus = readiness.toWorkOn.filter((item) =>
    byObjective.has(item.objective.objectiveId),
  );
  const focusIds = new Set(focus.map((item) => item.objective.objectiveId));
  const plan: [string, number][] = [
    ...focus.map((item): [string, number] => [
      item.objective.objectiveId,
      topicRevisionRules.perFocusObjective,
    ]),
    ...[...byObjective.keys()]
      .filter((id) => !focusIds.has(id))
      .map((id): [string, number] => [
        id,
        topicRevisionRules.perOtherObjective,
      ]),
  ];

  const questions = plan
    .flatMap(([objectiveId, count]) =>
      orderForPractice(byObjective.get(objectiveId) ?? [], answeredOnOwn).slice(
        0,
        count,
      ),
    )
    .slice(0, topicRevisionRules.maxQuestions);

  return { focus, questions };
}
