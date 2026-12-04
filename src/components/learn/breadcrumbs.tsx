import Link from "next/link";

export interface Crumb {
  label: string;
  /** Omit for the current page. */
  href?: string;
}

/** Where the student is: Learn › Mathematics › Algebra. */
export function Breadcrumbs({ items }: { items: readonly Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-2 text-slate-700">
        {items.map((item, index) => (
          <li key={item.label} className="flex items-center gap-2">
            {index > 0 ? <span aria-hidden="true">›</span> : null}
            {item.href ? (
              <Link
                href={item.href}
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                {item.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Marks content no reviewer has approved yet (CURRICULUM_STRATEGY.md). */
export function DraftBadge() {
  return (
    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-sm font-medium text-amber-900">
      Draft: not reviewed yet
    </span>
  );
}
