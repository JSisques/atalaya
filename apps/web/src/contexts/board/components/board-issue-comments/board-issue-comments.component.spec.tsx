import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BoardIssueComments } from "./board-issue-comments.component";

const url = "https://github.example/acme/api/issues/1";
const comment = (id: string, author: string | null, body: string) => ({
  id,
  author,
  body,
  createdAt: "2026-03-04T10:00:00.000Z",
});

describe("BoardIssueComments", () => {
  it("shows them as plain text, with their authors", () => {
    render(
      <BoardIssueComments
        comments={[
          comment("1", "octocat", "<b>one</b>\ntwo"),
          comment("2", null, "three"),
        ]}
        commentCount={2}
        url={url}
      />,
    );

    const body = screen.getByText(/<b>one<\/b>/);
    expect(body.textContent).toBe("<b>one</b>\ntwo");
    expect(body.className).toContain("whitespace-pre-wrap");
    expect(screen.getByText("octocat")).toBeDefined();
    expect(screen.getByText("Deleted account")).toBeDefined();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("says that there are none", () => {
    render(<BoardIssueComments comments={[]} commentCount={0} url={url} />);

    expect(screen.getByText("No comments yet")).toBeDefined();
  });

  it("says that it shows the last ones, with a link to GitHub", () => {
    render(
      <BoardIssueComments
        comments={[comment("1", "octocat", "a")]}
        commentCount={140}
        url={url}
      />,
    );

    expect(
      screen.getByText("Showing the last 1 of 140 comments."),
    ).toBeDefined();
    expect(
      screen
        .getByRole("link", { name: "See all comments on GitHub" })
        .getAttribute("href"),
    ).toBe(url);
  });
});
