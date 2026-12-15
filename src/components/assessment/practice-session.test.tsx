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

  it("explains a wrong answer with the AI tutor when it is on (ADR-019)", async () => {
    const user = userEvent.setup();
    const fetchMock = respondWith(
      { result: "incorrect", support: "independent" },
      {
        answer: "x = 5",
        explanation: "Subtract 5, then divide by 3.",
        ai: {
          why: "You added 5 instead of subtracting.",
          tip: "Undo in reverse.",
        },
        remaining: 19,
      },
    );
    render(
      <PracticeSession
        questions={questions}
        finishHref="/next"
        finishLabel="Next"
        aiTutor
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Why is my answer wrong?" }),
    ).toBeNull();
    await user.type(screen.getByLabelText("Your answer (x = …)"), "x = 25");
    await user.click(screen.getByRole("button", { name: "Check answer" }));
    await user.click(
      await screen.findByRole("button", { name: "Why is my answer wrong?" }),
    );

    const help = await screen.findByRole("region", {
      name: "Why your answer is wrong",
    });
    expect(help).toHaveTextContent("You added 5 instead of subtracting.");
    expect(help).toHaveTextContent("19 AI questions left today.");
    expect(
      screen.getByRole("region", { name: "How to solve it" }),
    ).toHaveTextContent("x = 5");
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "/api/v1/practice/questions/ALG-004-Q001/why-wrong",
    );
    expect(sentBody(fetchMock, 1)).toEqual({
      response: { type: "text", text: "x = 25" },
    });
  });

  it("says when the daily AI limit is reached", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock
      .mockResolvedValueOnce(
        Response.json({ result: "incorrect", support: "independent" }),
      )
      .mockResolvedValueOnce(
        Response.json({ error: "ai_daily_limit" }, { status: 429 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    render(
      <PracticeSession
        questions={questions}
        finishHref="/next"
        finishLabel="Next"
        aiTutor
      />,
    );
    await user.type(screen.getByLabelText("Your answer (x = …)"), "x = 25");
    await user.click(screen.getByRole("button", { name: "Check answer" }));
    await user.click(
      await screen.findByRole("button", { name: "Why is my answer wrong?" }),
    );
    expect(
      await screen.findByText(/used all your AI tutor questions for today/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Show me how" }),
    ).toBeInTheDocument();
  });

  it("never offers the AI tutor when it is off", async () => {
    const user = userEvent.setup();
    respondWith({ result: "incorrect", support: "independent" });
    render(
      <PracticeSession
        questions={questions}
        finishHref="/next"
        finishLabel="Next"
      />,
    );
    await user.type(screen.getByLabelText("Your answer (x = …)"), "x = 25");
    await user.click(screen.getByRole("button", { name: "Check answer" }));
    await screen.findByText(/Not quite/);
    expect(
      screen.queryByRole("button", { name: "Why is my answer wrong?" }),
    ).toBeNull();
  });
});
