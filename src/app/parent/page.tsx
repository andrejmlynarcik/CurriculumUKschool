import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { privacyContactEmail } from "@/components/privacy/contact";
import { parentMayAddStudents } from "@/infrastructure/auth";
import { unusedFamilyDays } from "@/modules/identity/families";
import { AcceptTerms } from "@/components/parent/accept-terms";
import { AddStudentForm } from "@/components/parent/add-student-form";
import { DeleteParentAccountForm } from "@/components/parent/delete-parent-account-form";
import { KeepStudentAccount } from "@/components/parent/keep-student-account";
import { StudentSummaryText } from "@/components/parent/student-summary-card";
import { getStudentSummary } from "@/infrastructure/assessment/progress-overview";
import { requireRole } from "@/infrastructure/auth/access";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";
import {
  getIdentityRepositories,
  getTermsAcceptances,
} from "@/infrastructure/repositories";
import { retentionStatus } from "@/modules/identity/retention";
import { listParentStudents } from "@/modules/identity/student-accounts";
import { currentTerms, termsStatus } from "@/modules/identity/terms";

export const metadata: Metadata = { title: "Parent dashboard" };

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/London",
});

export default function ParentDashboardPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Parent dashboard</h1>
      <Suspense fallback={<p role="status">Checking your sign-in…</p>}>
        <ParentDashboard />
      </Suspense>
    </>
  );
}

async function ParentDashboard() {
  const user = await requireRole("parent");
  // Only students linked to this parent: that link is the access proof.
  const students = await listParentStudents(user, {
    repos: getIdentityRepositories(),
  });
  const mayAdd = await parentMayAddStudents(user.uid);
  const terms = termsStatus(await getTermsAcceptances().get(user.uid));
  const config = getPublicFirebaseConfig();
  const summaries = await Promise.all(
    students.map((student) => getStudentSummary(student.id)),
  );
  // Students not signed in for 11 months (ADR-021).
  const now = new Date();
  const dueForDeletion = students.flatMap((student) => {
    const status = retentionStatus(student.activeAt, now);
    return status.warn ? [{ student, deleteOn: status.deleteOn }] : [];
  });

  return (
    <>
      {terms === "agreed" ? null : (
        <AcceptTerms
          version={currentTerms.version}
          confirmOnly={terms === "unconfirmed"}
          changedFrom={
            terms === "changed"
              ? dayFormat.format(new Date(currentTerms.effectiveFrom))
              : null
          }
        />
      )}

      <p className="max-w-prose text-lg">
        Students sign in at{" "}
        <Link href="/student/sign-in" className="underline">
          Student sign-in
        </Link>{" "}
        with the username and PIN you set here.
      </p>

      {dueForDeletion.length > 0 ? (
        <section
          aria-labelledby="inactive-heading"
          className="flex flex-col gap-4"
        >
          <h2 id="inactive-heading" className="text-2xl font-semibold">
            Accounts to be deleted
          </h2>
          <p className="max-w-prose">
            To protect children&apos;s data, a student who has not signed in for
            12 months is deleted.
          </p>
          {dueForDeletion.map(({ student, deleteOn }) => (
            <KeepStudentAccount
              key={student.id}
              studentId={student.id}
              displayName={student.displayName}
              lastActiveOn={dayFormat.format(student.activeAt)}
              deleteOn={dayFormat.format(deleteOn)}
            />
          ))}
        </section>
      ) : null}

      <section
        aria-labelledby="students-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="students-heading" className="text-2xl font-semibold">
          Your students
        </h2>
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          {students.length === 0 ? (
            <p>
              {mayAdd
                ? "No students yet. Add your first one."
                : "No students yet."}
            </p>
          ) : (
            <ul aria-label="Your students" className="flex flex-col gap-4">
              {students.map((student, index) => (
                <DashboardCard
                  key={student.id}
                  title={student.displayName}
                  href={`/parent/students/${student.id}`}
                >
                  <p className="text-sm text-slate-600">
                    Username: {student.username}
                  </p>
                  <StudentSummaryText summary={summaries[index]!} />
                </DashboardCard>
              ))}
            </ul>
          )}
          {mayAdd ? (
            <div className="card">
              <AddStudentForm />
            </div>
          ) : (
            <div className="flex max-w-prose flex-col gap-2 rounded-2xl border border-sky-300 bg-sky-50 p-4 text-slate-900">
              <h3 className="text-xl font-semibold">
                We&apos;re checking your account
              </h3>
              <p>
                Thanks for signing up. To keep children safe, we check who each
                parent is before they can add a child. We may contact you by
                email. Come back here later: once we&apos;ve checked, you can
                add your child on this page.
              </p>
              <p>
                If we haven&apos;t checked your account and you don&apos;t sign
                in for {unusedFamilyDays} days, we delete it.
              </p>
              <p>
                Questions? Email{" "}
                <a href={`mailto:${privacyContactEmail}`} className="underline">
                  {privacyContactEmail}
                </a>
                .
              </p>
            </div>
          )}
        </div>
      </section>

      <SignOutButton config={config} redirectTo="/parent/sign-in" />

      {config ? (
        <section
          aria-labelledby="your-account-heading"
          className="flex flex-col gap-4"
        >
          <h2 id="your-account-heading" className="text-2xl font-semibold">
            Your account
          </h2>
          <DeleteParentAccountForm
            config={config}
            studentNames={students.map((student) => student.displayName)}
          />
        </section>
      ) : null}
    </>
  );
}
