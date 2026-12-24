import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { BusyButton } from "./busy-button";

describe("BusyButton", () => {
  it("keeps focus while busy, and neither clicks nor submits", async () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const form = (busy: boolean) => (
      <form onSubmit={onSubmit}>
        <input aria-label="Answer" />
        <BusyButton type="submit" busy={busy} onClick={onClick}>
          Save
        </BusyButton>
      </form>
    );
    const { rerender } = render(form(false));
    const button = screen.getByRole("button", { name: "Save" });
    await userEvent.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);

    rerender(form(true));
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(button);
    await userEvent.type(screen.getByLabelText("Answer"), "7{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
