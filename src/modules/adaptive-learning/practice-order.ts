/**
 * The order of a practice session (ADR-013). Deterministic: questions
 * come in teaching order (by objective, then core, apply, challenge), but
 * those the student has already answered correctly on their own move to
 * the end as review, so practice starts where the student is.
 */
export interface OrderedQuestion<T> {
  question: T;
  /** Already answered correctly without help: practised again last. */
  review: boolean;
}

export function orderForPractice<T extends { id: string }>(
  questionsInTeachingOrder: readonly T[],
  answeredOnOwn: ReadonlySet<string>,
): OrderedQuestion<T>[] {
  const ordered = questionsInTeachingOrder.map((question) => ({
    question,
    review: answeredOnOwn.has(question.id),
  }));
  return [
    ...ordered.filter((entry) => !entry.review),
    ...ordered.filter((entry) => entry.review),
  ];
}
