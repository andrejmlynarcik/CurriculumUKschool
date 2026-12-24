import type { Metadata } from "next";

import { AdminSignInForm } from "@/components/auth/admin-sign-in-form";
import { getServerEnv } from "@/infrastructure/config/server-env";
import { getPublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

export const metadata: Metadata = {
  title: "Admin sign-in",
  robots: { index: false },
};

export default function AdminSignInPage() {
  const config = getPublicFirebaseConfig();
  return (
    <>
      <h1 className="text-3xl font-bold">Admin sign-in</h1>
      {config && getServerEnv().adminEmail ? (
        <>
          <p className="max-w-prose text-lg">
            For the person who runs this service. Parents and students sign in
            from the home page.
          </p>
          <AdminSignInForm config={config} />
          <p className="max-w-prose text-slate-700">
            Forgot your password? Use &quot;Forgot your password?&quot; on the
            parent sign-in page: it works for this account too.
          </p>
        </>
      ) : (
        <p role="status" className="max-w-prose">
          Admin sign-in isn&apos;t set up in this environment.
        </p>
      )}
    </>
  );
}
