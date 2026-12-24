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
  children,
}: {
  title: string;
  /** One line shown next to the title while the group is closed. */
  summary: string;
  /** 3 for a subject, 4 for a topic. */
  level: 3 | 4;
  children: ReactNode;
}) {
  const Heading = level === 3 ? "h3" : "h4";
  return (
    <details
      className={`group rounded-3xl border border-slate-200 ${level === 3 ? "bg-slate-50" : "bg-white"}`}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="flex flex-col">
          <Heading
            className={level === 3 ? "text-lg font-semibold" : "font-semibold"}
          >
            {title}
          </Heading>
          <span className="text-sm text-slate-700">{summary}</span>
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
