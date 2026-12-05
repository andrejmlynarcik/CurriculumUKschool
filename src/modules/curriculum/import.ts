import {
  catalogFromSource,
  validatedContent,
  type CurriculumSource,
} from "./load";
import {
  planImport,
  questionTopicsOf,
  toCurriculumItems,
  type CurriculumStore,
  type ImportPlan,
} from "./versioning";

export class CurriculumImportError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`Curriculum import refused:\n${problems.join("\n")}`);
    this.name = "CurriculumImportError";
  }
}

/**
 * Imports the authoring copy into the store (ADR-002). All or nothing:
 * invalid content, or any change to an already-imported version, stops
 * the import before anything is written.
 */
export async function importCurriculum(
  source: CurriculumSource,
  store: CurriculumStore,
  { dryRun, now }: { dryRun: boolean; now: Date },
): Promise<ImportPlan> {
  // Throws on invalid content or lesson Markdown.
  const content = validatedContent(source);
  catalogFromSource(source, { includeUnreviewed: true });

  const items = toCurriculumItems(
    content,
    source.readBody,
    questionTopicsOf(source.files),
  );
  const plan = planImport(await store.listCurrent(), items);
  if (plan.errors.length > 0) throw new CurriculumImportError(plan.errors);
  if (!dryRun && plan.write.length > 0) await store.save(plan.write, now);
  return plan;
}
