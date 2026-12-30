import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { ParentSees } from "@/components/student/parent-sees";
import { StudentChoices } from "@/components/student/student-choices";
import {
  requireRole,
  requireStudentAccess,
} from "@/infrastructure/auth/access";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";
import {
  getAiTutorSettings,
  getExamSchedules,
} from "@/infrastructure/repositories";

export const metadata: Metadata = { title: "Me" };

export default function StudentMePage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Me</h1>
      <Suspense fallback={<p role="status">Loading…</p>}>
        <Me />
      </Suspense>
    </>
  );
}

async function Me() {
  const user = await requireRole("student");
  const { student } = await requireStudentAccess(user.uid, "student");
  const [aiTutor, exams] = await Promise.all([
    getAiTutorSettings().get(student.id),
    getExamSchedules().getSettings(student.id),
  ]);

  return (
    <>
      <div className="card flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-indigo-700 text-2xl font-bold text-white"
        >
          {[...student.displayName][0]?.toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="text-xl font-semibold break-words">
            {student.displayName}
          </p>
          <p className="text-slate-700">Year {student.yearGroup}</p>
        </div>
      </div>

      <section
        aria-labelledby="parent-sees-heading"
        className="flex flex-col gap-3 rounded-3xl border border-sky-300 bg-sky-50 p-5 text-slate-900"
      >
        <h2 id="parent-sees-heading" className="text-xl font-semibold">
          What your parent can see
        </h2>
        <ParentSees />
        <ul className="flex flex-col">
          {[
            ["/privacy/students", "What we keep about you, and why"],
            ["/terms/students", "The rules"],
          ].map(([href, label]) => (
            <li key={href}>
              <Link
                href={href!}
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <StudentChoices
        aiTutor={{
          tutorOn: aiTutor.tutorOn,
          agreed: aiTutor.studentAgreedAt !== null,
        }}
        extraTime={{
          percent: exams.extraTimePercent,
          agreed: exams.extraTimeAgreedAt !== null,
        }}
      />

      <SignOutButton
        config={getPublicFirebaseConfig()}
        redirectTo="/student/sign-in"
      />
    </>
  );
}
