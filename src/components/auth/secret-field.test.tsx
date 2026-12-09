import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SecretField } from "./secret-field";

describe("SecretField", () => {
  it("hides what was typed until asked, then hides it again", async () => {
    const user = userEvent.setup();
    render(<SecretField label="Password" kind="password" name="password" />);

    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");
    expect(input).toHaveAttribute("name", "password");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Your password is visible",
    );

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(input).toHaveAttribute("type", "password");
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("names the button after what the field holds", () => {
    render(<SecretField label="New PIN for Sam" kind="PIN" name="pin" />);
    expect(screen.getByRole("button", { name: "Show PIN" })).toBeVisible();
  });
});
