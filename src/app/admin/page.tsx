import type { Metadata } from "next";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireRole } from "@/infrastructure/auth/access";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default function AdminPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Admin</h1>
      <Suspense fallback={<p role="status">Checking your sign-in…</p>}>
        <Admin />
      </Suspense>
    </>
  );
}

async function Admin() {
  await requireRole("admin");
  return (
    <>
      <p className="max-w-prose text-lg">
        You&apos;re signed in as the admin. Families will be listed here soon.
        For safety, you&apos;re signed out after an hour.
      </p>
      <SignOutButton
        config={getPublicFirebaseConfig()}
        redirectTo="/admin/sign-in"
      />
    </>
  );
}
