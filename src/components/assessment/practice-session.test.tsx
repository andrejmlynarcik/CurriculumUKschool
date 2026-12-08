import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PracticeQuestion } from "@/modules/assessment/practice";

import { PracticeSession } from "./practice-session";

const questions: PracticeQuestion[] = [
  {
    id: "ALG-004-Q001",
    prompt: "Solve 3x + 5 = 20.",
    difficulty: "core",
    hintCount: 2,
    review: false,
    input: { type: "equation", variable: "x" },
  },
  {
    id: "ALG-001-Q001",
    prompt: "Which expression means 5 more than n?",
    difficulty: "core",
    hintCount: 0,
    review: true,
    input: { type: "choice", options: ["5n", "n + 5"] },
  },
];

function respondWith(...bodies: unknown[]) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const body of bodies) {
    fetchMock.mockResolvedValueOnce(Response.json(body));
  }
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const sentBody = (fetchMock: ReturnType<typeof respondWith>, call: number) =>
  JSON.parse(String(fetchMock.mock.calls[call]?.[1]?.body)) as unknown;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("PracticeSession", () => {
  it("goes from a wrong answer, through a hint, to a correct one", async () => {
    const user = userEvent.setup();
    const fetchMock = respondWith(
      { result: "incorrect", support: "independent" },
      { hint: "Undo the + 5 first." },
      {
        result: "correct",
        support: "with_hints",
        explanation: "Subtract 5, then divide by 3.",
      },
      { result: "correct", support: "independent", explanation: "Add 5." },
    );
    render(
      <PracticeSession
        questions={questions}
        finishHref="/next"
        finishLabel="Next lesson"
      />,
    );

    const field = screen.getByLabelText("Your answer (x = …)");
    await user.type(field, "15");
    await user.click(screen.getByRole("button", { name: "Check answer" }));
    expect(await screen.findByText(/Not quite/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show a hint" }));
    expect(await screen.findByText("Undo the + 5 first.")).toBeInTheDocument();
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "/api/v1/practice/questions/ALG-004-Q001/hints",
    );
    expect(sentBody(fetchMock, 1)).toEqual({ index: 0 });
    expect(
      screen.getByRole("button", { name: "Another hint" }),
    ).toBeInTheDocument();
    await user.clear(field);
    await user.type(field, "5");
    await user.click(screen.getByRole("button", { name: "Check answer" }));

    expect(await screen.findByText("Correct, with hints!")).toBeInTheDocument();
    expect(fetchMock.mock.calls[2]?.[0]).toBe(
      "/api/v1/practice/questions/ALG-004-Q001/attempts",
    );
    // The browser sends only the answer: the server knows the help given.
    expect(sentBody(fetchMock, 2)).toEqual({
      response: { type: "text", text: "5" },
    });

    await user.click(screen.getByRole("button", { name: "Next question" }));
    expect(
      screen.getByText(
        "Question 2 of 2 · Review: you answered this on your own before",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "n + 5" }));
    await user.click(screen.getByRole("button", { name: "Check answer" }));
    expect(sentBody(fetchMock, 3)).toEqual({
      response: { type: "choice", optionIndex: 1 },
    });
    expect(
      screen.queryByRole("button", { name: /hint/ }),
    ).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Finish" }));

    expect(
      screen.getByRole("heading", { name: "Practice complete" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/2 of 2 questions. 1 was on your own/),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Next lesson" })).toHaveAttribute(
      "href",
      "/next",
    );
  });

  it("shows how to solve it, then counts the answer as supported", async () => {
    const user = userEvent.setup();
    const fetchMock = respondWith(
      { answer: "x = 5", explanation: "Subtract 5, then divide by 3." },
      {
        result: "correct",
        support: "after_worked_example",
        explanation: "Subtract 5, then divide by 3.",
      },
    );
    render(
      <PracticeSession
        questions={questions.slice(0, 1)}
        finishHref="/next"
        finishLabel="Next lesson"
      />,
    );

    await user.click(screen.getByRole("button", { name: "Show me how" }));
    expect(await screen.findByText("x = 5")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Show a hint" }),
    ).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Your answer (x = …)"), "5");
    await user.click(screen.getByRole("button", { name: "Check answer" }));

    expect(sentBody(fetchMock, 1)).toEqual({
      response: { type: "text", text: "5" },
    });
    expect(
      await screen.findByText("Correct, after seeing how!"),
    ).toBeInTheDocument();
  });

  it("asks for an answer before checking a multiple-choice question", async () => {
    const user = userEvent.setup();
    const fetchMock = respondWith();
    render(
      <PracticeSession
        questions={questions.slice(1)}
        finishHref="/next"
        finishLabel="Next lesson"
      />,
    );

    await user.click(screen.getByRole("button", { name: "Check answer" }));

    await waitFor(() =>
      expect(
        screen.getByText("Choose one of the answers."),
      ).toBeInTheDocument(),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
