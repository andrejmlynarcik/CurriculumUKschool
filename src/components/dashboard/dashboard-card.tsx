import Link from "next/link";
import type { ReactNode } from "react";

/** A dashboard tile. Without `href` it is shown as "Coming soon". */
export function DashboardCard({
  title,
  href,
  children,
}: {
  title: string;
  href?: string;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-slate-300 p-4">
      <h3 className="text-lg font-semibold">
        {href ? (
          <Link href={href} className="underline underline-offset-4">
            {title}
          </Link>
        ) : (
          title
        )}
      </h3>
      <div className="text-slate-700">{children}</div>
      {href ? null : (
        <p className="mt-auto text-sm font-medium text-indigo-800">
          Coming soon
        </p>
      )}
    </li>
  );
}

export function DashboardGrid({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <ul aria-label={label} className="grid gap-4 sm:grid-cols-2">
      {children}
    </ul>
  );
}
