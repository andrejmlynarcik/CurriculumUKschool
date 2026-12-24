"use client";

import type { ButtonHTMLAttributes } from "react";

/**
 * A button that ignores presses while a request runs. It uses
 * aria-disabled, not disabled: a disabled button loses keyboard focus, so
 * a keyboard user would start again from the top of the page.
 */
export function BusyButton({
  busy,
  onClick,
  ...button
}: { busy: boolean } & Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "disabled" | "aria-disabled"
>) {
  return (
    <button
      {...button}
      aria-disabled={busy || undefined}
      onClick={(event) => {
        // Also stops the form: Enter in a field presses its submit button.
        if (busy) event.preventDefault();
        else onClick?.(event);
      }}
    />
  );
}
