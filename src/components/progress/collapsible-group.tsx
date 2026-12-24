import type { ReactNode } from "react";

/**
 * A subject or topic in a progress list, closed by default so a long
 * list reads as a few headings with a one-line summary each. The
 * heading stays a real heading inside the summary, for screen readers.
 */
export function CollapsibleGroup({
  title,
  summary,
  level,
  bar,
  children,
}: {
  title: string;
  /** One line shown next to the title while the group is closed. */
  summary: string;
  /** 2 for a section of the page, 3 for a subject, 4 for a topic. */
  level: 2 | 3 | 4;
  /** Shown as a bar from 0 to 1. The summary must say it in words. */
  bar?: number;
  children: ReactNode;
}) {
  const Heading = `h${level}` as const;
  return (
    <details
      className={`group rounded-3xl border border-slate-200 ${level === 3 ? "bg-slate-50" : "bg-white"}`}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col">
          <Heading
            className={level === 4 ? "font-semibold" : "text-lg font-semibold"}
          >
            {title}
          </Heading>
          <span className="text-sm text-slate-700">{summary}</span>
          {bar === undefined ? null : (
            <span
              aria-hidden="true"
              className="mt-2 block h-1.5 max-w-sm rounded-full bg-slate-200"
            >
              <span
                className="block h-1.5 rounded-full bg-emerald-700"
                style={{ width: `${bar * 100}%` }}
              />
            </span>
          )}
        </span>
        <span
          aria-hidden="true"
          className="text-slate-600 transition-transform group-open:rotate-180"
        >
          ▾
        </span>
      </summary>
      <div className="flex flex-col gap-3 px-4 pb-4">{children}</div>
    </details>
  );
}
