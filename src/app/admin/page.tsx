import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

import {
  FamilyCheckForm,
  InvitationEmailButton,
  RemoveFamilyButton,
} from "@/components/admin/family-forms";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireRole } from "@/infrastructure/auth/access";
import { getFamilyPolicy } from "@/infrastructure/auth";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";
import {
  getFamilies,
  getTermsAcceptances,
} from "@/infrastructure/repositories";
import {
  mayAddStudents,
  unusedFamilyDays,
  type Family,
} from "@/modules/identity/families";
import type { TermsAcceptance } from "@/modules/identity/terms";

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

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/London",
});

async function Admin() {
  await requireRole("admin");
  const policy = getFamilyPolicy();
  const terms = getTermsAcceptances();
  const families = await Promise.all(
    (await getFamilies().list()).map(async (family) => ({
      ...family,
      agreement: family.signedUp ? await terms.get(family.signedUp.uid) : null,
    })),
  );
  const toCheck = families.filter((family) => !family.check);
  const invited = families.filter((family) => family.check && !family.signedUp);
  const checked = families.filter((family) => family.check && family.signedUp);

  return (
    <>
      <p className="max-w-prose text-lg">
        Families using the service. You can&apos;t see anything about their
        children here. For safety, you&apos;re signed out after an hour.
      </p>
      <p className="max-w-prose">
        Invitations nobody uses are deleted after {unusedFamilyDays} days. So
        are unchecked accounts with no child, {unusedFamilyDays} days after
        their last sign-in.
      </p>

      <FamilySection
        title={`Waiting for your check (${toCheck.length})`}
        empty="Nobody is waiting."
      >
        {toCheck.map((family) => {
          const allowed = mayAddStudents(family, policy);
          return (
            <FamilyCard key={family.email} family={family}>
              <p>
                {allowed
                  ? "They were on the invited list, so they can already add a child. Please record your check."
                  : "They can't add a child until you record your check."}
              </p>
              <FamilyCheckForm email={family.email} />
              {allowed ? null : (
                <RemoveFamilyButton email={family.email} waiting />
              )}
            </FamilyCard>
          );
        })}
      </FamilySection>

      <section aria-labelledby="invite-heading" className="flex flex-col gap-4">
        <h2 id="invite-heading" className="text-2xl font-semibold">
          Invite a family
        </h2>
        <p className="max-w-prose text-slate-700">
          Check who they are first. They can then add a child as soon as they
          sign up.
        </p>
        <FamilyCheckForm />
      </section>

      <FamilySection
        title={`Invited, not signed up yet (${invited.length})`}
        empty="No open invitations."
      >
        {invited.map((family) => (
          <FamilyCard key={family.email} family={family}>
            <InvitationEmailButton email={family.email} />
            <RemoveFamilyButton email={family.email} waiting={false} />
          </FamilyCard>
        ))}
      </FamilySection>

      <FamilySection
        title={`Checked families (${checked.length})`}
        empty="No checked families yet."
      >
        {checked.map((family) => (
          <FamilyCard key={family.email} family={family} />
        ))}
      </FamilySection>

      <SignOutButton
        config={getPublicFirebaseConfig()}
        redirectTo="/admin/sign-in"
      />
    </>
  );
}

function FamilySection({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: ReactNode[];
}) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold">{title}</h2>
      {children.length > 0 ? (
        <ul className="flex flex-col gap-4">{children}</ul>
      ) : (
        <p>{empty}</p>
      )}
    </section>
  );
}

function FamilyCard({
  family,
  children,
}: {
  family: Family & { agreement: TermsAcceptance | null };
  children?: ReactNode;
}) {
  const { invitedAt, signedUp, check, agreement } = family;
  const facts: [string, string][] = [];
  if (invitedAt) facts.push(["Invited", dayFormat.format(invitedAt)]);
  if (signedUp) {
    facts.push(
      ["Signed up", dayFormat.format(signedUp.at)],
      [
        "Confirmed parental responsibility",
        agreement?.parentalResponsibility
          ? dayFormat.format(agreement.acceptedAt)
          : "Not yet",
      ],
    );
  }
  if (check) {
    facts.push(
      ["You checked", dayFormat.format(check.at)],
      ["How you know them", check.note],
    );
  }
  return (
    <li className="flex max-w-prose flex-col gap-3 rounded-lg border border-slate-300 p-4">
      <h3 className="text-lg font-semibold break-all">{family.email}</h3>
      <dl className="flex flex-col gap-1">
        {facts.map(([term, value]) => (
          <div key={term}>
            <dt className="inline font-medium">{term}:</dt>{" "}
            <dd className="inline break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </li>
  );
}
