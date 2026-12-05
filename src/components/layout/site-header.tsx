import Link from "next/link";
import { Suspense } from "react";

import { AccountStatus } from "./account-status";
import { MainNav, NavLinks } from "./main-nav";
import { mainNavItems } from "./navigation";

export function SiteHeader() {
  return (
    <header className="bg-indigo-700 text-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-lg text-lg font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
        >
          Year 8 Learning Adventure
        </Link>
        {/* The current URL is request data; the links show at once. */}
        <Suspense fallback={<NavLinks items={mainNavItems} pathname={null} />}>
          <MainNav items={mainNavItems} />
        </Suspense>
        <Suspense fallback={null}>
          <AccountStatus />
        </Suspense>
      </div>
    </header>
  );
}
