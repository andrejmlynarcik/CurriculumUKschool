"use client";

import { signOut } from "firebase/auth";
import { useState } from "react";

import { getClientAuth } from "@/infrastructure/firebase/client";
import type { PublicFirebaseConfig } from "@/infrastructure/firebase/public-config";

import { endServerSession } from "./server-session";
import { loadPage } from "./full-page-navigation";

export function SignOutButton({
  config,
  redirectTo,
}: {
  config: PublicFirebaseConfig | null;
  redirectTo: string;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await endServerSession();
        if (config) await signOut(getClientAuth(config)).catch(() => undefined);
        loadPage(redirectTo);
      }}
      className="min-h-11 self-start rounded-md border border-slate-400 px-4 font-semibold hover:bg-slate-100 disabled:opacity-60"
    >
      {busy ? "Signing out…" : "Sign out"}
    </button>
  );
}
