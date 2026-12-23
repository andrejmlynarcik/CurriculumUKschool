/** One subject's rows, split into its topics, in teaching order. */
export interface SubjectGroup<Row> {
  subjectId: string;
  subjectName: string;
  rows: readonly Row[];
  topics: readonly {
    topicId: string;
    topicName: string;
    rows: readonly Row[];
  }[];
}

/**
 * Groups rows by subject, then topic, keeping the order they arrive in
 * (the catalogue's teaching order).
 */
export function groupBySubjectAndTopic<
  Row extends {
    subjectId: string;
    subjectName: string;
    topicId: string;
    topicName: string;
  },
>(rows: readonly Row[]): SubjectGroup<Row>[] {
  const subjects: {
    subjectId: string;
    subjectName: string;
    rows: Row[];
    topics: { topicId: string; topicName: string; rows: Row[] }[];
  }[] = [];
  for (const row of rows) {
    let subject = subjects.find((group) => group.subjectId === row.subjectId);
    if (!subject) {
      subject = {
        subjectId: row.subjectId,
        subjectName: row.subjectName,
        rows: [],
        topics: [],
      };
      subjects.push(subject);
    }
    subject.rows.push(row);
    let topic = subject.topics.find((group) => group.topicId === row.topicId);
    if (!topic) {
      topic = { topicId: row.topicId, topicName: row.topicName, rows: [] };
      subject.topics.push(topic);
    }
    topic.rows.push(row);
  }
  return subjects;
}
