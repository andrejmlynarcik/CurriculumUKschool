import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { KeepStudentAccount } from "./keep-student-account";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

afterEach(() => {
  vi.unstubAllGlobals();
  refresh.mockReset();
});

function respond(status: number) {
  const fetchMock = vi.fn<typeof fetch>();
  fetchMock.mockResolvedValueOnce(
    Response.json(status === 200 ? { deleteOn: "2027-12-20" } : {}, { status }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const props = {
  studentId: "student-1",
  displayName: "Robin",
  lastActiveOn: "3 January 2026",
  deleteOn: "3 January 2027",
};

describe("KeepStudentAccount (ADR-021)", () => {
  it("says when the account will be deleted", () => {
    render(<KeepStudentAccount {...props} />);
    expect(
      screen.getByText(/has not signed in since 3 January 2026/),
    ).toHaveTextContent(
      "Robin has not signed in since 3 January 2026. Unless Robin signs in, their account and all their learning data will be deleted on 3 January 2027.",
    );
  });

  it("keeps the account for 12 more months", async () => {
    const user = userEvent.setup();
    const fetchMock = respond(200);
    render(<KeepStudentAccount {...props} />);
    await user.click(
      screen.getByRole("button", { name: "Keep Robin's account" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Robin's account is kept for 12 more months.",
    );
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/v1/parent/students/student-1/keep",
    );
    expect(refresh).toHaveBeenCalled();
  });

  it("says so when keeping fails", async () => {
    const user = userEvent.setup();
    respond(500);
    render(<KeepStudentAccount {...props} />);
    await user.click(
      screen.getByRole("button", { name: "Keep Robin's account" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong. Please try again.",
    );
  });
});
