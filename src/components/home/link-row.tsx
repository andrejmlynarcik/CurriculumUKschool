import Link from "next/link";
import type { ReactNode } from "react";

import { LineIcon } from "@/components/layout/line-icon";

/** A rounded row that is one link: an icon, a title and a short line. */
export function LinkRow({
  href,
  title,
  icon,
  iconLook,
  children,
}: {
  href: string;
  title: string;
  icon: ReactNode;
  /** Background and text colour of the icon's circle. */
  iconLook: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-[2rem] border border-slate-200 bg-white p-2.5 pr-4 hover:border-slate-500"
    >
      <span
        className={`flex size-12 shrink-0 items-center justify-center rounded-full ${iconLook}`}
      >
        <LineIcon>{icon}</LineIcon>
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-slate-700">{children}</span>
      </span>
      <LineIcon>
        <path d="M9 5l7 7-7 7" />
      </LineIcon>
    </Link>
  );
}
