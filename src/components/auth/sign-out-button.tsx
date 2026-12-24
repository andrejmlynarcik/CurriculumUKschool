"use client";

import { signOut } from "firebase/auth";
import { useState } from "react";

import { BusyButton } from "@/components/forms/busy-button";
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
    <BusyButton
      type="button"
      busy={busy}
      onClick={async () => {
        setBusy(true);
        await endServerSession();
        if (config) await signOut(getClientAuth(config)).catch(() => undefined);
        loadPage(redirectTo);
      }}
      className="min-h-11 self-start rounded-md border border-slate-400 px-4 font-semibold hover:bg-slate-100 aria-disabled:opacity-60"
    >
      {busy ? "Signing out…" : "Sign out"}
    </BusyButton>
  );
}
