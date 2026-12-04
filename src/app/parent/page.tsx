import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { AddStudentForm } from "@/components/parent/add-student-form";
import { ResetPinForm } from "@/components/parent/reset-pin-form";
import { getCurrentUser } from "@/infrastructure/auth";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";
import { getIdentityRepositories } from "@/infrastructure/repositories";
import { listParentStudents } from "@/modules/identity/student-accounts";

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

  const students = await listParentStudents(user, {
    repos: getIdentityRepositories(),
  });

  return (
    <>
      <p className="max-w-prose text-lg">
        You&apos;re signed in. Students sign in at{" "}
        <Link href="/student/sign-in" className="underline">
          Student sign-in
        </Link>{" "}
        with the username and PIN you set here.
      </p>

      <section
        aria-labelledby="students-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="students-heading" className="text-2xl font-semibold">
          Your students
        </h2>
        {students.length === 0 ? (
          <p>No students yet. Add one below.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {students.map((student) => (
              <li
                key={student.id}
                className="flex flex-col gap-2 rounded-md border border-slate-300 p-4"
              >
                <p>
                  <span className="font-semibold">{student.displayName}</span>{" "}
                  <span className="text-slate-700">
                    (username: {student.username})
                  </span>
                </p>
                <ResetPinForm
                  studentId={student.id}
                  displayName={student.displayName}
                />
              </li>
            ))}
          </ul>
        )}
        <AddStudentForm />
      </section>

      <SignOutButton
        config={getPublicFirebaseConfig()}
        redirectTo="/parent/sign-in"
      />
    </>
  );
}
