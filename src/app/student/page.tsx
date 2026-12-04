import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { getCurrentUser } from "@/infrastructure/auth";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";
import { getIdentityRepositories } from "@/infrastructure/repositories";

export const metadata: Metadata = { title: "Student area" };

export default function StudentAreaPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Student area</h1>
      <Suspense fallback={<p role="status">Checking your sign-in…</p>}>
        <StudentHome />
      </Suspense>
    </>
  );
}

async function StudentHome() {
  const user = await getCurrentUser();
  if (user?.role !== "student") redirect("/student/sign-in");
  // The ID comes from the verified session, never from the request.
  const profile = await getIdentityRepositories().studentProfiles.getById(
    user.uid,
  );
  if (!profile) redirect("/student/sign-in");

  return (
    <>
      <h2 className="text-2xl font-semibold">Hi, {profile.displayName}!</h2>
      <p className="max-w-prose text-lg">
        Your lessons and quizzes arrive in the first learning slice.
      </p>
      <SignOutButton
        config={getPublicFirebaseConfig()}
        redirectTo="/student/sign-in"
      />
    </>
  );
}
