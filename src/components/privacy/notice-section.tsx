import type { ReactNode } from "react";

/**
 * One section of a privacy notice or the terms, closed by default so the
 * page reads as a short list of headings. The heading stays a real h2
 * inside the summary, so screen readers can still jump between sections.
 */
export function NoticeSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="group rounded-2xl border border-slate-200 px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
        <h2 className="text-xl font-semibold">{title}</h2>
        <span
          aria-hidden="true"
          className="text-slate-600 transition-transform group-open:rotate-180"
        >
          ▾
        </span>
      </summary>
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </details>
  );
}
