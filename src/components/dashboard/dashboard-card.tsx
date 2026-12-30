import Link from "next/link";
import type { ReactNode } from "react";

/** A card in a list, its title linking to the full page. */
export function DashboardCard({
  title,
  href,
  children,
}: {
  title: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <li className="card flex flex-col gap-2">
      <h3 className="text-lg font-semibold">
        <Link href={href} className="underline underline-offset-4">
          {title}
        </Link>
      </h3>
      <div className="text-slate-700">{children}</div>
    </li>
  );
}
