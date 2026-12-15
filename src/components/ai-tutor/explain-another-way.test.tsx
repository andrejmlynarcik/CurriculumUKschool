import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ExplainAnotherWay } from "./explain-another-way";

afterEach(() => {
  vi.unstubAllGlobals();
});

function respond(body: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>();
  fetchMock.mockResolvedValueOnce(Response.json(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("ExplainAnotherWay", () => {
  it("shows the AI tutor's explanation with a warning", async () => {
    const user = userEvent.setup();
    const fetchMock = respond({
      ai: { explanation: "Undo the last step first.", example: "x + 2 = 5" },
      remaining: 1,
    });
    render(<ExplainAnotherWay lessonId="ALG-004-L01" />);
    await user.click(
      screen.getByRole("button", { name: "Explain it another way" }),
    );
    expect(
      await screen.findByText("Undo the last step first."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/the lesson above is the one to trust/),
    ).toHaveTextContent("1 AI question left today.");
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/v1/learn/lessons/ALG-004-L01/explain",
    );
  });

  it("explains a refusal in plain words", async () => {
    const user = userEvent.setup();
    respond({ error: "ai_daily_limit" }, 429);
    render(<ExplainAnotherWay lessonId="ALG-004-L01" />);
    await user.click(
      screen.getByRole("button", { name: "Explain it another way" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "You have used all your AI tutor questions for today.",
    );
  });
});
