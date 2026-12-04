/**
 * The Markdown subset lessons may use (docs/CURRICULUM_FORMAT.md):
 * headings (## and ###), paragraphs, bulleted and numbered lists,
 * tables, **bold** and `maths or code`. A leading "# Title" line is
 * dropped: the page shows the lesson title itself.
 *
 * Anything else (links, images, HTML, quotes, code blocks, deeper
 * headings) is reported as an issue, so content tests catch it, and is
 * shown as plain text, never as markup.
 */

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "code"; text: string };

export type LessonBlock =
  | { type: "heading"; level: 2 | 3; content: Inline[] }
  | { type: "paragraph"; content: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "table"; header: Inline[][]; rows: Inline[][][] };

export interface LessonMarkdown {
  blocks: LessonBlock[];
  /** Unsupported syntax, with 1-based line numbers. */
  issues: string[];
}

const unsupportedInline: [RegExp, string][] = [
  [/!?\[[^\]]*\]\([^)]*\)/, "links and images are not supported"],
  [/<\/?[a-z][^>]*>/i, "HTML is not supported"],
];

function parseInline(text: string, line: number, issues: string[]): Inline[] {
  for (const [pattern, message] of unsupportedInline) {
    if (pattern.test(text)) issues.push(`line ${line}: ${message}`);
  }
  const parts: Inline[] = [];
  const pattern = /\*\*(.+?)\*\*|`([^`]+)`/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) {
      parts.push({ type: "text", text: text.slice(last, match.index) });
    }
    parts.push(
      match[1] !== undefined
        ? { type: "strong", text: match[1] }
        : { type: "code", text: match[2] ?? "" },
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ type: "text", text: text.slice(last) });
  if (parts.some((part) => part.type === "text" && part.text.includes("*"))) {
    issues.push(
      `line ${line}: italics and stray * are not supported (use × for times)`,
    );
  }
  return parts;
}

const listItem = /^(?:([-*])|(\d+)\.)\s+(.*)$/;
const tableSeparator = /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/;

function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

export function parseLessonMarkdown(source: string): LessonMarkdown {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: LessonBlock[] = [];
  const issues: string[] = [];
  let index = 0;

  // An optional "# Title" first line duplicates the lesson title.
  while (index < lines.length && lines[index]?.trim() === "") index++;
  if (lines[index]?.startsWith("# ")) index++;

  while (index < lines.length) {
    const raw = lines[index] ?? "";
    const line = raw.trim();
    const lineNumber = index + 1;

    if (line === "") {
      index++;
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1]?.length ?? 0;
      if (level === 2 || level === 3) {
        blocks.push({
          type: "heading",
          level,
          content: parseInline(heading[2] ?? "", lineNumber, issues),
        });
      } else {
        issues.push(`line ${lineNumber}: only ## and ### headings are allowed`);
        blocks.push({
          type: "paragraph",
          content: [{ type: "text", text: line }],
        });
      }
      index++;
      continue;
    }

    if (line.startsWith("```") || line.startsWith(">")) {
      issues.push(
        `line ${lineNumber}: ${line.startsWith(">") ? "quotes" : "code blocks"} are not supported`,
      );
    }

    if (line.startsWith("|")) {
      const header = tableCells(line);
      const separator = lines[index + 1]?.trim() ?? "";
      if (!tableSeparator.test(separator)) {
        issues.push(
          `line ${lineNumber}: a table needs a |---| line after its header`,
        );
      }
      index += tableSeparator.test(separator) ? 2 : 1;
      const rows: Inline[][][] = [];
      while ((lines[index] ?? "").trim().startsWith("|")) {
        const cells = tableCells(lines[index] ?? "");
        if (cells.length !== header.length) {
          issues.push(
            `line ${index + 1}: table row has ${cells.length} cells, expected ${header.length}`,
          );
        }
        rows.push(cells.map((cell) => parseInline(cell, index + 1, issues)));
        index++;
      }
      blocks.push({
        type: "table",
        header: header.map((cell) => parseInline(cell, lineNumber, issues)),
        rows,
      });
      continue;
    }

    const first = listItem.exec(line);
    if (first) {
      const ordered = first[2] !== undefined;
      const items: string[] = [];
      while (index < lines.length) {
        const current = lines[index] ?? "";
        const match = listItem.exec(current.trim());
        if (match && (match[2] !== undefined) === ordered) {
          items.push(match[3] ?? "");
        } else if (/^\s+\S/.test(current) && items.length > 0) {
          // An indented line continues the previous item.
          items[items.length - 1] += ` ${current.trim()}`;
        } else {
          break;
        }
        index++;
      }
      blocks.push({
        type: "list",
        ordered,
        items: items.map((item) => parseInline(item, lineNumber, issues)),
      });
      continue;
    }

    // A paragraph runs until a blank line or another block starts.
    const text: string[] = [];
    while (index < lines.length) {
      const current = (lines[index] ?? "").trim();
      if (
        current === "" ||
        /^#{1,6}\s/.test(current) ||
        current.startsWith("|") ||
        listItem.test(current)
      ) {
        break;
      }
      text.push(current);
      index++;
    }
    blocks.push({
      type: "paragraph",
      content: parseInline(text.join(" "), lineNumber, issues),
    });
  }

  return { blocks, issues };
}
