"use client";

import { useId, useState, type InputHTMLAttributes } from "react";

/**
 * A password or PIN field with a button to show or hide what was typed
 * (the GOV.UK pattern): the button reads "Show password" or "Hide
 * password", and a hidden status line tells screen reader users which.
 */
export function SecretField({
  label,
  kind,
  labelClassName = "font-medium",
  className = "flex flex-col gap-1",
  inputClassName = "min-h-11 min-w-0 flex-1 rounded-md border border-slate-400 px-3",
  ...input
}: {
  label: string;
  /** What the field holds, for the button: "Show PIN". */
  kind: "password" | "PIN";
  labelClassName?: string;
  className?: string;
  inputClassName?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id" | "className">) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const thing = kind;

  return (
    <div className={className}>
      <label htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type={shown ? "text" : "password"}
          className={inputClassName}
          {...input}
        />
        <button
          type="button"
          aria-controls={id}
          aria-label={`${shown ? "Hide" : "Show"} ${thing}`}
          onClick={() => setShown((value) => !value)}
          className="min-h-11 shrink-0 rounded-md border border-slate-400 bg-white px-3 text-sm font-medium text-slate-900 hover:bg-slate-100"
        >
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      <p role="status" className="sr-only">
        {shown ? `Your ${thing} is visible` : ""}
      </p>
    </div>
  );
}
