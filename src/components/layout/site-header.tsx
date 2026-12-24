import Link from "next/link";
import { Suspense } from "react";

import { AccountStatus } from "./account-status";
import { MainNav } from "./main-nav";

export function SiteHeader() {
  return (
    <header>
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-4">
        <Link
          href="/"
          className="mr-auto inline-flex min-h-11 items-center rounded-2xl text-lg font-bold"
        >
          Year 8 Learning Adventure
        </Link>
        <Suspense fallback={null}>
          <AccountStatus />
        </Suspense>
        {/* The current URL is request data. */}
        <Suspense fallback={null}>
          <MainNav />
        </Suspense>
      </div>
    </header>
  );
}
