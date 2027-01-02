import {
  createEvent,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BoardColumn } from "./board-column.component";

const item = {
  id: "1",
  type: "issue" as const,
  project: "ui-kit",
  number: 14,
  title: "Add Badge",
  url: "https://github.example/acme/ui-kit/issues/14",
  column: "done" as const,
  status: "Done",
  closeReason: "completed" as const,
  draft: false,
  pullRequests: [],
};

const moves = {
  onMove: () => {},
  onOpen: () => {},
  onDropCard: () => {},
  focused: { current: null },
  onHiddenFocus: () => {},
};

const CARD = "application/x-atalaya-card";
const transfer = (type: string) => ({
  types: [type],
  getData: (asked: string) => (asked === type ? "7" : ""),
});

describe("BoardColumn", () => {
  it("is a region named by its heading, with its count and cards", () => {
    render(
      <BoardColumn {...moves} column="done" items={[item]} shownOnMobile />,
    );

    const region = screen.getByRole("region", { name: "Done 1" });
    expect(screen.getByRole("heading", { name: "Done 1" })).toBeDefined();
    expect(within(region).getByRole("list")).toBeDefined();
    expect(within(region).getAllByRole("listitem")).toHaveLength(1);
    // The column scrolls: the keyboard reaches it through the titles.
    expect(
      within(region).getByRole("button", { name: "Add Badge" }),
    ).toBeDefined();
  });

  it("says that it is empty, and hides on mobile if it is not chosen", () => {
    render(
      <BoardColumn
        {...moves}
        column="backlog"
        items={[]}
        shownOnMobile={false}
      />,
    );

    const region = screen.getByRole("region", { name: "Backlog 0" });
    expect(within(region).getByText("No issues here")).toBeDefined();
    expect(region.className).toContain("max-md:hidden");
  });

  it("is highlighted under a card, and takes its drop", () => {
    const onDropCard = vi.fn();
    render(
      <BoardColumn
        {...moves}
        onDropCard={onDropCard}
        column="done"
        items={[item]}
        shownOnMobile
      />,
    );
    const region = screen.getByRole("region");
    const dataTransfer = transfer(CARD);
    const highlighted = () => region.className.includes("outline-dashed");
    const leaveTo = (target: Element) => {
      const event = createEvent.dragLeave(region, { dataTransfer });
      Object.defineProperty(event, "relatedTarget", { value: target });
      fireEvent(region, event);
    };

    // `false` says that the drop is allowed.
    expect(fireEvent.dragOver(region, { dataTransfer })).toBe(false);
    expect(highlighted()).toBe(true);
    // Over a card of the column, the drag is still in the column.
    leaveTo(screen.getByRole("listitem"));
    expect(highlighted()).toBe(true);
    leaveTo(document.body);
    expect(highlighted()).toBe(false);
    fireEvent.dragOver(region, { dataTransfer });
    expect(fireEvent.drop(region, { dataTransfer })).toBe(false);

    expect(highlighted()).toBe(false);
    expect(onDropCard).toHaveBeenCalledExactlyOnceWith("7");
  });

  it.each(["Files", "text/uri-list"])("does nothing for %s", (type) => {
    const onDropCard = vi.fn();
    render(
      <BoardColumn
        {...moves}
        onDropCard={onDropCard}
        column="done"
        items={[]}
        shownOnMobile
      />,
    );
    const region = screen.getByRole("region");
    const dataTransfer = transfer(type);

    expect(fireEvent.dragOver(region, { dataTransfer })).toBe(true);
    expect(region.className).not.toContain("outline-dashed");
    expect(fireEvent.drop(region, { dataTransfer })).toBe(true);
    expect(onDropCard).not.toHaveBeenCalled();
  });
});
