"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { isActivePath, type NavItem } from "./navigation";

interface MainNavProps {
  items: readonly NavItem[];
}

/** Highlights the current section. Reads the URL: render inside Suspense. */
export function MainNav({ items }: MainNavProps) {
  return <NavLinks items={items} pathname={usePathname()} />;
}

/** The links alone; with no pathname nothing is highlighted. */
export function NavLinks({
  items,
  pathname,
}: MainNavProps & { pathname: string | null }) {
  return (
    <nav aria-label="Main">
      <ul className="-mx-3 flex flex-wrap gap-1 sm:mx-0 sm:gap-2">
        {items.map((item) => {
          const active = pathname !== null && isActivePath(item.href, pathname);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "inline-flex min-h-11 items-center rounded-lg px-3 text-base font-medium",
                  "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-400",
                  active
                    ? "bg-white text-indigo-800"
                    : "text-white hover:bg-indigo-600",
                ].join(" ")}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
