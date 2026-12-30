"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const dashboards = {
  parent: { label: "a parent", href: "/parent" },
  student: { label: "a student", href: "/student" },
  admin: { label: "the admin", href: "/admin" },
} as const;

type Status = keyof typeof dashboards | null | "unknown";

/**
 * Who is signed in, in the header. The header belongs to the root
 * layout, which Next.js keeps across page changes, so the status is
 * fetched again on every page change instead of being rendered once.
 */
export function AccountStatus() {
  const pathname = usePathname();
  const [status, setStatus] = useState<Status>("unknown");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/auth/session", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { user?: { role?: unknown } | null } | null) => {
        const role = body?.user?.role;
        setStatus(
          role === "parent" || role === "student" || role === "admin"
            ? role
            : null,
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("unknown");
      });
    return () => controller.abort();
  }, [pathname]);

  if (status === "unknown") return null;
  if (status === null) {
    return <p className="text-sm text-slate-600">Not signed in</p>;
  }
  const { href } = dashboards[status];
  const menuHas =
    status !== "admin" &&
    (pathname === href || pathname.startsWith(`${href}/`));
  return (
    // On a phone, a student's own pages leave the room to the page.
    <p
      className={`flex items-center gap-2 text-sm ${menuHas && status === "student" ? "max-sm:hidden" : ""}`}
    >
      <span>Signed in as {dashboards[status].label}</span>
      {/* The menu already offers it inside its own area. */}
      {menuHas ? null : (
        <Link
          href={href}
          className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        >
          My dashboard
        </Link>
      )}
    </p>
  );
}
