import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { BoardItemRestResponseDto } from "@/core/api/api.types";
import { BoardCard } from "./board-card.component";

const item: BoardItemRestResponseDto = {
  id: "1",
  type: "issue",
  project: "ui-kit",
  number: 14,
  title: "Add Badge",
  url: "https://github.example/acme/ui-kit/issues/14",
  column: "in-progress",
  status: "In progress",
  closeReason: null,
  draft: false,
  pullRequests: [],
};

const card = (changes: Partial<BoardItemRestResponseDto> = {}) => {
  render(
    <ul>
      <BoardCard item={{ ...item, ...changes }} />
    </ul>,
  );
  return screen.getByRole("listitem");
};

describe("BoardCard", () => {
  it("shows its project, number and title, as a link to GitHub", () => {
    const text = card().textContent;

    expect(text).toContain("ui-kit");
    expect(text).toContain("#14");
    const link = screen.getByRole("link", {
      name: "Add Badge, issue on GitHub",
    });
    expect(link.getAttribute("href")).toBe(item.url);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    // The status is only for the backlog.
    expect(text).not.toContain("In progress");
  });

  it("links its pull requests, with the project of another repository", () => {
    const url = "https://github.example/acme/ui-kit/pull/25";
    card({
      pullRequests: [
        { project: "ui-kit", number: 25, title: "a", url, state: "open" },
        {
          project: "react-kit",
          number: 3,
          title: "b",
          url: "https://github.example/acme/react-kit/pull/3",
          state: "merged",
        },
      ],
    });

    const own = screen.getByRole("link", {
      name: "#25 open, pull request on GitHub",
    });
    expect(own.getAttribute("href")).toBe(url);
    expect(
      screen.getByRole("link", {
        name: "react-kit #3 merged, pull request on GitHub",
      }),
    ).toBeDefined();
  });

  it.each([
    ["Todo", "Todo"],
    [null, "No status"],
  ])("shows the status %s in the backlog", (status, text) => {
    expect(card({ column: "backlog", status }).textContent).toContain(text);
  });

  it.each([
    ["not-planned", "Not planned"],
    ["duplicate", "Duplicate"],
  ] as const)("says that it was closed as %s", (closeReason, text) => {
    expect(card({ column: "done", closeReason }).textContent).toContain(text);
  });

  it.each([
    [false, "Pull request without an issue"],
    [true, "Pull request without an issue · draft"],
  ])("says that it is a pull request, draft: %s", (draft, text) => {
    card({ type: "pull-request", column: "in-review", status: null, draft });

    expect(screen.getByText(text)).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Add Badge, pull request on GitHub" }),
    ).toBeDefined();
  });
});
