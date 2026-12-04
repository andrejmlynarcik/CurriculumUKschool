import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { getCurrentUser } from "@/infrastructure/auth";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

export const metadata: Metadata = { title: "Parent area" };

export default function ParentAreaPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Parent area</h1>
      <Suspense fallback={<p role="status">Checking your sign-in…</p>}>
        <ParentHome />
      </Suspense>
    </>
  );
}

async function ParentHome() {
  const user = await getCurrentUser();
  if (user?.role !== "parent") redirect("/parent/sign-in");

  return (
    <>
      <p className="max-w-prose text-lg">
        You&apos;re signed in. The parent dashboard arrives in a later step of
        the project foundation.
      </p>
      <SignOutButton
        config={getPublicFirebaseConfig()}
        redirectTo="/parent/sign-in"
      />
    </>
  );
}
