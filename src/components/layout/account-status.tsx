import Link from "next/link";

import { getCurrentUser } from "@/infrastructure/auth";

/**
 * Who is signed in, in the header. Reads the session cookie: render it
 * inside a <Suspense> boundary.
 */
export async function AccountStatus() {
  const user = await getCurrentUser();
  if (!user) {
    return <p className="text-sm text-indigo-100">Not signed in</p>;
  }
  const home = user.role === "parent" ? "/parent" : "/student";
  return (
    <p className="flex items-center gap-2 text-sm">
      <span>Signed in as a {user.role}</span>
      <Link
        href={home}
        className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
      >
        My dashboard
      </Link>
    </p>
  );
}
