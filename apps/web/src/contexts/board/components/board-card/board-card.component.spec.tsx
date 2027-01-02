import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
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

const onMove = vi.fn();
const onOpen = vi.fn();
const card = (changes: Partial<BoardItemRestResponseDto> = {}) => {
  render(
    <ul>
      <BoardCard
        item={{ ...item, ...changes }}
        onMove={onMove}
        onOpen={onOpen}
        focused={{ current: null }}
        onHiddenFocus={() => {}}
      />
    </ul>,
  );
  return screen.getByRole("listitem");
};

describe("BoardCard", () => {
  it("shows its project, number and title, which opens the issue", async () => {
    const text = card().textContent;

    expect(text).toContain("ui-kit");
    expect(text).toContain("#14");
    expect(screen.queryByRole("link")).toBeNull();
    // The status is only for the backlog.
    expect(screen.queryByText("In progress", { selector: "p" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Add Badge" }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it("links the title of a pull request to GitHub", () => {
    card({ type: "pull-request", column: "in-review" });

    const link = screen.getByRole("link", {
      name: "Add Badge, pull request on GitHub",
    });
    expect(link.getAttribute("href")).toBe(item.url);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(screen.queryByRole("button")).toBeNull();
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

  it("moves an issue with a select of the four columns", async () => {
    onMove.mockClear();
    card();
    const select = screen.getByRole<HTMLSelectElement>("combobox", {
      name: "Column of Add Badge",
    });
    expect(select.value).toBe("in-progress");
    expect([...select.options].map((option) => option.textContent)).toEqual([
      "Backlog",
      "In progress",
      "In review",
      "Done",
    ]);
    expect(select.className).toContain("max-md:h-11");

    await userEvent.selectOptions(select, "Done");

    expect(onMove).toHaveBeenCalledExactlyOnceWith("done");
  });

  it("drags an issue, also by its links, which do not drag alone", () => {
    const element = card({
      pullRequests: [
        {
          project: "ui-kit",
          number: 25,
          title: "a",
          url: "https://github.example/acme/ui-kit/pull/25",
          state: "open",
        },
      ],
    });
    const setData = vi.fn();

    expect(element.getAttribute("draggable")).toBe("true");
    for (const link of screen.getAllByRole("link")) {
      expect(link.getAttribute("draggable")).toBe("false");
    }
    fireEvent.dragStart(element, { dataTransfer: { setData } });
    expect(setData).toHaveBeenCalledWith("application/x-atalaya-card", "1");
    expect(element.className).toContain("opacity-45");
    fireEvent.dragEnd(element);
    expect(element.className).not.toContain("opacity-45");
  });

  it("does not move a pull request", () => {
    const element = card({ type: "pull-request", column: "in-review" });

    expect(screen.queryByRole("combobox")).toBeNull();
    expect(element.getAttribute("draggable")).toBe("false");
    expect(screen.getByRole("link").getAttribute("draggable")).toBeNull();
  });
});
