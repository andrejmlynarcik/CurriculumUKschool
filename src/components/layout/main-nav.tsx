"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import {
  inStudentArea,
  isActivePath,
  isQuestionPage,
  mainNavItems,
  studentNavItems,
  type NavItem,
} from "./navigation";

/** The menu for the current area. Reads the URL: render inside Suspense. */
export function MainNav() {
  const pathname = usePathname();
  if (!inStudentArea(pathname)) {
    // The home page has the same two links as large buttons.
    const className = pathname === "/" ? "max-sm:hidden" : "";
    return (
      <NavLinks
        items={mainNavItems}
        pathname={pathname}
        className={className}
      />
    );
  }
  return (
    <NavLinks
      items={studentNavItems}
      pathname={pathname}
      icons={studentIcons}
      className={isQuestionPage(pathname) ? "max-sm:hidden" : "tab-bar"}
    />
  );
}

const icon = (paths: ReactNode) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className="size-5 shrink-0"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {paths}
  </svg>
);

const studentIcons: Record<string, ReactNode> = {
  "/student": icon(
    <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  ),
  "/student/learn": icon(
    <path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13C17 4 14 4.5 12 6zM12 6v13" />,
  ),
};

/** The links alone; with no pathname nothing is highlighted. */
export function NavLinks({
  items,
  pathname,
  icons = {},
  className = "",
}: {
  items: readonly NavItem[];
  pathname: string | null;
  icons?: Record<string, ReactNode>;
  className?: string;
}) {
  return (
    <nav aria-label="Main" className={className}>
      <ul className="flex w-fit flex-wrap gap-1 rounded-[1.75rem] bg-zinc-200 p-1.5">
        {items.map((item) => {
          const active = pathname !== null && isActivePath(item, pathname);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold sm:px-5 sm:text-base ${
                  active ? "bg-ink text-white" : "bg-white hover:bg-zinc-100"
                }`}
              >
                {icons[item.href]}
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
