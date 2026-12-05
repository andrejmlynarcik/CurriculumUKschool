import { createHash } from "node:crypto";

import type { CurriculumReport, RawCurriculumFile } from "./validate";

/**
 * Curriculum versioning (ADR-002). Git holds the authoring copy; an
 * import stores each item in Firestore with its version. Items are:
 *
 * - objectives, lessons (with their Markdown body) and questions, whose
 *   version is authored: changing their content needs a higher version
 * - subjects and topics, which have no authored version: the import
 *   numbers them 1, 2, 3… as their content changes
 *
 * Every imported version is archived and never overwritten.
 */
export const curriculumItemKinds = [
  "subject",
  "topic",
  "objective",
  "lesson",
  "question",
] as const;
export type CurriculumItemKind = (typeof curriculumItemKinds)[number];

/** Kinds whose version the import assigns. */
const automaticallyVersioned: readonly CurriculumItemKind[] = [
  "subject",
  "topic",
];

export interface CurriculumItem {
  kind: CurriculumItemKind;
  id: string;
  /** Authored, or assigned by planImport for subjects and topics. */
  version: number;
  /**
   * The validated JSON, as authored. A topic's objectives are separate
   * items; the topic keeps their IDs, in order, as `objectiveIds`.
   */
  data: Record<string, unknown>;
  /** Lessons only: the Markdown body. */
  body?: string;
  /** Objectives and questions: the topic that holds them. */
  topicId?: string;
  /** SHA-256 of the content (not the version). */
  contentHash: string;
}

/** A stable key for an item, e.g. "lesson_ALG-004-L01". */
export function itemKey(item: { kind: CurriculumItemKind; id: string }) {
  return `${item.kind}_${item.id}`;
}

/** JSON with sorted keys and no undefined values, for stable hashing. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => [k, canonical(v)]),
    );
  }
  return value;
}

function plain(value: object): Record<string, unknown> {
  return canonical(value) as Record<string, unknown>;
}

type Unhashed = Omit<CurriculumItem, "contentHash">;

/** Hash of the item's content; the version number is not part of it. */
export function hashItem({ kind, id, data, body, topicId }: Unhashed): string {
  return createHash("sha256")
    .update(JSON.stringify(canonical({ kind, id, data, body, topicId })))
    .digest("hex");
}

function withHash(item: Unhashed): CurriculumItem {
  return { ...item, contentHash: hashItem(item) };
}

/**
 * Splits validated content into items. `readBody` returns a lesson's
 * Markdown given its path from `lessonContentPaths`. Subjects and
 * topics get version 0 here; planImport numbers them.
 */
export function toCurriculumItems(
  content: CurriculumReport["content"],
  readBody: (path: string) => string,
  questionTopics: ReadonlyMap<string, string>,
): CurriculumItem[] {
  return [
    ...content.subjects.map((subject) =>
      withHash({
        kind: "subject",
        id: subject.id,
        version: 0,
        data: plain(subject),
      }),
    ),
    ...content.topics.flatMap((topic) => {
      const { objectives, ...rest } = topic;
      return [
        withHash({
          kind: "topic",
          id: topic.id,
          version: 0,
          data: plain({
            ...rest,
            objectiveIds: objectives.map((objective) => objective.id),
          }),
        }),
        ...objectives.map((objective) =>
          withHash({
            kind: "objective",
            id: objective.id,
            version: objective.version,
            data: plain(objective),
            topicId: topic.id,
          }),
        ),
      ];
    }),
    ...content.lessons.map((lesson) =>
      withHash({
        kind: "lesson",
        id: lesson.id,
        version: lesson.version,
        data: plain(lesson),
        body: readBody(content.lessonContentPaths[lesson.id] ?? ""),
      }),
    ),
    ...content.questions.map((question) =>
      withHash({
        kind: "question",
        id: question.id,
        version: question.version,
        data: plain(question),
        topicId: questionTopics.get(question.id) ?? "",
      }),
    ),
  ];
}

/** Which topic's question bank each question is in. */
export function questionTopicsOf(
  files: readonly RawCurriculumFile[],
): Map<string, string> {
  const topics = new Map<string, string>();
  for (const file of files) {
    const content = file.content as {
      kind?: unknown;
      topicId?: unknown;
      questions?: unknown;
    } | null;
    if (
      content?.kind !== "question-bank" ||
      typeof content.topicId !== "string" ||
      !Array.isArray(content.questions)
    ) {
      continue;
    }
    for (const question of content.questions as { id?: unknown }[]) {
      if (typeof question.id === "string") {
        topics.set(question.id, content.topicId);
      }
    }
  }
  return topics;
}

export interface StoredVersion {
  kind: CurriculumItemKind;
  id: string;
  version: number;
  contentHash: string;
}

export interface ImportPlan {
  /** New items and new versions, to store and archive. */
  write: CurriculumItem[];
  unchanged: number;
  /** Problems that stop the whole import. */
  errors: string[];
  /** Items in Firestore that the source no longer has. Kept as they are. */
  notInSource: string[];
}

/**
 * Compares the source with what Firestore holds. Nothing is written if
 * any item would overwrite an imported version.
 */
export function planImport(
  stored: readonly StoredVersion[],
  items: readonly CurriculumItem[],
): ImportPlan {
  const current = new Map(stored.map((entry) => [itemKey(entry), entry]));
  const plan: ImportPlan = {
    write: [],
    unchanged: 0,
    errors: [],
    notInSource: [],
  };

  for (const item of items) {
    const existing = current.get(itemKey(item));
    current.delete(itemKey(item));
    const unchanged = existing?.contentHash === item.contentHash;

    if (automaticallyVersioned.includes(item.kind)) {
      if (existing && unchanged) {
        plan.unchanged++;
      } else {
        plan.write.push({ ...item, version: (existing?.version ?? 0) + 1 });
      }
    } else if (!existing || item.version > existing.version) {
      plan.write.push(item);
    } else if (item.version < existing.version) {
      plan.errors.push(
        `${item.kind} ${item.id}: version ${item.version} is older than the imported version ${existing.version}`,
      );
    } else if (!unchanged) {
      plan.errors.push(
        `${item.kind} ${item.id}: content changed but version ${item.version} was already imported; increase its version`,
      );
    } else {
      plan.unchanged++;
    }
  }
  plan.notInSource = [...current.values()].map(
    (entry) => `${entry.kind} ${entry.id}`,
  );
  return plan;
}

/**
 * Rebuilds curriculum files from stored items, so content read back from
 * Firestore goes through exactly the same validation as the Git copy.
 */
export function itemsToFiles(items: readonly CurriculumItem[]): {
  files: RawCurriculumFile[];
  bodies: Map<string, string>;
} {
  const files: RawCurriculumFile[] = [];
  const bodies = new Map<string, string>();
  const banks = new Map<string, unknown[]>();
  const objectives = new Map<string, Record<string, unknown>>();
  for (const item of items) {
    if (item.kind === "objective") objectives.set(item.id, item.data);
  }

  for (const item of items) {
    switch (item.kind) {
      case "subject":
        files.push({ path: `subject/${item.id}.json`, content: item.data });
        break;
      case "topic": {
        const { objectiveIds, ...topic } = item.data;
        const ids = Array.isArray(objectiveIds) ? objectiveIds : [];
        files.push({
          path: `topic/${item.id}.json`,
          content: {
            ...topic,
            // A missing objective fails validation instead of vanishing.
            objectives: ids.map((id) => objectives.get(String(id)) ?? { id }),
          },
        });
        break;
      }
      case "objective":
        break;
      case "lesson": {
        const directory = `lesson/${item.id}/`;
        files.push({ path: `${directory}lesson.json`, content: item.data });
        const contentFile = item.data.contentFile;
        if (typeof contentFile === "string" && item.body !== undefined) {
          bodies.set(`${directory}${contentFile}`, item.body);
        }
        break;
      }
      case "question": {
        const topicId = item.topicId ?? "";
        const bank = banks.get(topicId) ?? [];
        bank.push(item.data);
        banks.set(topicId, bank);
        break;
      }
    }
  }
  for (const [topicId, questions] of banks) {
    files.push({
      path: `question-bank/${topicId}.json`,
      content: { kind: "question-bank", topicId, questions },
    });
  }
  files.sort((a, b) => a.path.localeCompare(b.path));
  return { files, bodies };
}

/**
 * Persistence port for imported curriculum (Firestore on the server; in
 * memory in unit tests).
 */
export interface CurriculumStore {
  /** The current version of every imported item. */
  listCurrent(): Promise<CurriculumItem[]>;
  /**
   * Stores new items and versions as current, and archives each one.
   * @throws if an archived version already exists (never overwritten).
   */
  save(items: readonly CurriculumItem[], importedAt: Date): Promise<void>;
}
