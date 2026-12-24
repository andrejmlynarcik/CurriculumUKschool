"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";

import { BusyButton } from "@/components/forms/busy-button";
import { SecretField } from "@/components/auth/secret-field";
import {
  SessionRequestError,
  sendJson,
} from "@/components/auth/server-session";

const fieldLabels = {
  username: "Username",
  displayName: "Display name",
  pin: "PIN",
} as const;

export function AddStudentForm() {
  const router = useRouter();
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setError(null);
    setFields({});
    setCreated(null);
    try {
      await sendJson("/api/v1/parent/students", {
        username: String(form.get("username") ?? ""),
        displayName: String(form.get("displayName") ?? ""),
        pin: String(form.get("pin") ?? ""),
      });
      setCreated(String(form.get("displayName") ?? ""));
      formElement.reset();
      router.refresh();
    } catch (caught) {
      if (caught instanceof SessionRequestError && caught.fields) {
        setFields(caught.fields);
        setError("Please fix the highlighted fields.");
      } else if (
        caught instanceof SessionRequestError &&
        caught.code === "username_taken"
      ) {
        setFields({ username: "is already taken" });
        setError("That username is taken. Choose another.");
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex max-w-sm flex-col gap-4"
    >
      <h3 className="text-xl font-semibold">Add a student</h3>
      <p id={`${id}-rules`} className="text-sm text-slate-700">
        Usernames are 3–20 letters, digits or underscores. PINs are 4–6 digits;
        easy ones like 1234 are not allowed. Use a first name or nickname only.
      </p>
      {(Object.keys(fieldLabels) as (keyof typeof fieldLabels)[]).map(
        (name) => (
          <div key={name} className="flex flex-col gap-1">
            {name === "pin" ? (
              <SecretField
                label={fieldLabels[name]}
                kind="PIN"
                name={name}
                inputMode="numeric"
                autoComplete="new-password"
                required
                aria-invalid={fields[name] ? true : undefined}
                aria-describedby={`${fields[name] ? `${id}-${name} ` : ""}${id}-rules`}
                inputClassName="min-h-11 min-w-0 flex-1 rounded-md border border-slate-400 px-3 aria-invalid:border-red-700"
              />
            ) : (
              <>
                <label htmlFor={`${id}-${name}-input`} className="font-medium">
                  {fieldLabels[name]}
                </label>
                <input
                  id={`${id}-${name}-input`}
                  name={name}
                  type="text"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  aria-invalid={fields[name] ? true : undefined}
                  aria-describedby={`${fields[name] ? `${id}-${name} ` : ""}${id}-rules`}
                  className="min-h-11 rounded-md border border-slate-400 px-3 aria-invalid:border-red-700"
                />
              </>
            )}
            {fields[name] ? (
              <span id={`${id}-${name}`} className="text-red-700">
                {fieldLabels[name]} {fields[name]}
              </span>
            ) : null}
          </div>
        ),
      )}
      {error ? (
        <p role="alert" className="font-medium text-red-700">
          {error}
        </p>
      ) : null}
      {created ? (
        <p role="status" className="font-medium text-green-800">
          {created} can now sign in.
        </p>
      ) : null}
      <BusyButton
        type="submit"
        busy={busy}
        className="min-h-11 rounded-md bg-indigo-700 px-4 font-semibold text-white hover:bg-indigo-800 aria-disabled:opacity-60"
      >
        {busy ? "Please wait…" : "Add student"}
      </BusyButton>
    </form>
  );
}
