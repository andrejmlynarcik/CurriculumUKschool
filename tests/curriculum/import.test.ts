// @vitest-environment node
import path from "node:path";

import { describe, expect, it } from "vitest";

import { fileCurriculumSource } from "@/infrastructure/curriculum/catalog";
import {
  CurriculumImportError,
  importCurriculum,
} from "@/modules/curriculum/import";
import { createInMemoryCurriculumStore } from "@/modules/curriculum/in-memory-store";
import {
  catalogFromSource,
  type CurriculumSource,
} from "@/modules/curriculum/load";
import { itemsToFiles } from "@/modules/curriculum/versioning";

const root = path.resolve(__dirname, "../../curriculum");
const now = new Date("2026-12-05T12:00:00Z");

/** The real curriculum with one file's JSON changed. */
function edited(
  edit: (path: string, content: Record<string, unknown>) => void,
): CurriculumSource {
  const source = fileCurriculumSource(root);
  return {
    ...source,
    files: source.files.map((file) => {
      const content = structuredClone(file.content) as Record<string, unknown>;
      edit(file.path, content);
      return { ...file, content };
    }),
  };
}

function editLesson(id: string, change: Record<string, unknown>) {
  return edited((_, content) => {
    if (content.kind === "lesson" && content.id === id) {
      Object.assign(content, change);
    }
  });
}

async function catalogSnapshot(source: CurriculumSource) {
  const catalog = catalogFromSource(source, { includeUnreviewed: true });
  const subjects = await catalog.listSubjects();
  const lessons = subjects.flatMap((s) => s.topics.flatMap((t) => t.lessons));
  return {
    subjects,
    bodies: await Promise.all(lessons.map((l) => catalog.getLessonBody(l.id))),
    questions: await Promise.all(
      lessons.map((l) => catalog.getLessonQuestions(l.id)),
    ),
  };
}

describe("curriculum import", () => {
  it("refuses data Firestore cannot store, such as an array inside an array", async () => {
    const store = createInMemoryCurriculumStore();
    await expect(
      store.save(
        [
          {
            kind: "question",
            id: "GRA-004-Q001",
            version: 1,
            data: {
              figure: {
                lines: [
                  {
                    points: [
                      [0, 0],
                      [1, 1],
                    ],
                  },
                ],
              },
            },
            contentHash: "0".repeat(64),
          },
        ],
        now,
      ),
    ).rejects.toThrow("array inside an array");
  });

  it("imports everything once, then finds nothing changed", async () => {
    const store = createInMemoryCurriculumStore();
    const first = await importCurriculum(fileCurriculumSource(root), store, {
      dryRun: false,
      now,
    });
    expect(first.write.length).toBeGreaterThan(0);
    expect(first.unchanged).toBe(0);
    expect(store.archive.size).toBe(first.write.length);

    const second = await importCurriculum(fileCurriculumSource(root), store, {
      dryRun: false,
      now,
    });
    expect(second).toEqual({
      write: [],
      unchanged: first.write.length,
      errors: [],
      notInSource: [],
    });
  });

  it("reads back exactly what the Git copy serves", async () => {
    const store = createInMemoryCurriculumStore();
    await importCurriculum(fileCurriculumSource(root), store, {
      dryRun: false,
      now,
    });
    const { files, bodies } = itemsToFiles(await store.listCurrent());
    const imported: CurriculumSource = {
      files,
      fileExists: (file) => bodies.has(file),
      readBody: (file) => bodies.get(file) ?? "",
    };

    expect(await catalogSnapshot(imported)).toEqual(
      await catalogSnapshot(fileCurriculumSource(root)),
    );
  });

  it("writes nothing on a dry run", async () => {
    const store = createInMemoryCurriculumStore();
    const plan = await importCurriculum(fileCurriculumSource(root), store, {
      dryRun: true,
      now,
    });
    expect(plan.write.length).toBeGreaterThan(0);
    expect(await store.listCurrent()).toEqual([]);
  });

  it("archives a new version and keeps the old one", async () => {
    const store = createInMemoryCurriculumStore();
    await importCurriculum(fileCurriculumSource(root), store, {
      dryRun: false,
      now,
    });
    const plan = await importCurriculum(
      editLesson("ALG-004-L01", { title: "Two-step equations", version: 3 }),
      store,
      { dryRun: false, now },
    );

    expect(
      plan.write.map((item) => `${item.kind} ${item.id} v${item.version}`),
    ).toEqual(["lesson ALG-004-L01 v3"]);
    expect(store.archive.get("lesson_ALG-004-L01@2")?.data.title).toBe(
      "Solving two-step equations",
    );
    expect(store.archive.get("lesson_ALG-004-L01@3")?.data.title).toBe(
      "Two-step equations",
    );
  });

  it("refuses changed content without a new version, writing nothing", async () => {
    const store = createInMemoryCurriculumStore();
    await importCurriculum(fileCurriculumSource(root), store, {
      dryRun: false,
      now,
    });
    const before = await store.listCurrent();

    // A changed lesson without a new version, plus a valid new version
    // of another lesson: neither is written.
    const source = edited((_, content) => {
      if (content.kind === "lesson" && content.id === "ALG-004-L01") {
        content.title = "Changed";
      }
      if (content.kind === "lesson" && content.id === "ALG-005-L01") {
        content.version = 3;
        content.estimatedMinutes = 25;
      }
    });
    const refused = importCurriculum(source, store, { dryRun: false, now });

    await expect(refused).rejects.toThrow(CurriculumImportError);
    await expect(refused).rejects.toThrow(
      "lesson ALG-004-L01: content changed but version 2 was already imported; increase its version",
    );
    expect(await store.listCurrent()).toEqual(before);
  });

  it("refuses an older version than the imported one", async () => {
    const store = createInMemoryCurriculumStore();
    await importCurriculum(editLesson("ALG-004-L01", { version: 4 }), store, {
      dryRun: false,
      now,
    });
    await expect(
      importCurriculum(fileCurriculumSource(root), store, {
        dryRun: false,
        now,
      }),
    ).rejects.toThrow(
      "lesson ALG-004-L01: version 2 is older than the imported version 4",
    );
  });

  it("numbers topic versions itself when a topic changes", async () => {
    const store = createInMemoryCurriculumStore();
    await importCurriculum(fileCurriculumSource(root), store, {
      dryRun: false,
      now,
    });
    const plan = await importCurriculum(
      edited((_, content) => {
        if (content.kind === "topic" && content.id === "algebra") {
          content.name = "Algebra Forest";
        }
      }),
      store,
      { dryRun: false, now },
    );
    expect(
      plan.write.map((item) => `${item.kind} ${item.id} v${item.version}`),
    ).toEqual(["topic algebra v2"]);
  });

  it("refuses invalid content before reading the store", async () => {
    const store = createInMemoryCurriculumStore();
    await expect(
      importCurriculum(
        editLesson("ALG-004-L01", { objectiveIds: ["ALG-999"] }),
        store,
        { dryRun: false, now },
      ),
    ).rejects.toThrow("Curriculum content is invalid");
    expect(await store.listCurrent()).toEqual([]);
  });

  it("keeps items that are no longer in the source", async () => {
    const store = createInMemoryCurriculumStore();
    await importCurriculum(fileCurriculumSource(root), store, {
      dryRun: false,
      now,
    });
    const source = fileCurriculumSource(root);
    const withoutQuestionBank: CurriculumSource = {
      ...source,
      files: source.files.filter(
        (file) => !file.path.endsWith("questions.json"),
      ),
    };
    const plan = await importCurriculum(withoutQuestionBank, store, {
      dryRun: false,
      now,
    });
    expect(plan.notInSource).toContain("question ALG-004-Q001");
    expect(plan.write).toEqual([]);
  });
});
