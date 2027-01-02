import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BoardIssueError } from "./board-issue-error.component";

const problem = (code: string, status: number) =>
  new ProblemDetailsError({
    type: "about:blank",
    title: "Error",
    status,
    detail: "boom",
    code,
  });

const alert = (error: unknown, mayBeDone = false) => {
  render(<BoardIssueError error={error} mayBeDone={mayBeDone} />);
  return screen.getByRole("alert").textContent;
};

const MAY_BE_DONE = "GitHub may have done it";

describe("BoardIssueError", () => {
  it.each([
    ["GITHUB_ISSUE_REJECTED", 422, "GitHub does not allow this change."],
    ["GITHUB_ISSUE_FAILED", 503, "GitHub does not answer. Try again later."],
    ["BOARD_ITEM_NOT_FOUND", 404, "This issue is no longer on the board."],
    ["BOARD_REPOSITORY_NOT_FOUND", 404, "This repository is not active."],
    ["GITHUB_SIGN_IN_REQUIRED", 403, "Sign out and sign in again"],
    ["GITHUB_ISSUE_UNCONFIRMED", 503, MAY_BE_DONE],
  ])("says what %s means", (code, status, text) => {
    expect(alert(problem(code, status))).toContain(text);
  });

  it.each([
    ["no connection", problem("NETWORK_ERROR", 0)],
    ["a gateway without an answer", problem("UNKNOWN_ERROR", 502)],
    ["an unreadable answer", problem("UNKNOWN_ERROR", 201)],
  ])("says that it may be done after %s, if it may", (_, error) => {
    expect(alert(error, true)).toContain(MAY_BE_DONE);
  });

  it("does not say it for a request that can be repeated", () => {
    expect(alert(problem("NETWORK_ERROR", 0))).toContain(
      "The server could not be reached.",
    );
  });

  it("does not say it for a rejection of the API", () => {
    expect(alert(problem("GITHUB_ISSUE_FAILED", 503), true)).not.toContain(
      MAY_BE_DONE,
    );
  });
});
