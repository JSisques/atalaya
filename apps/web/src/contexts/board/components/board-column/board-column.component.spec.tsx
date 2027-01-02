import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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

describe("BoardColumn", () => {
  it("is a region named by its heading, with its count and cards", () => {
    render(<BoardColumn column="done" items={[item]} shownOnMobile />);

    const region = screen.getByRole("region", { name: "Done 1" });
    expect(screen.getByRole("heading", { name: "Done 1" })).toBeDefined();
    expect(within(region).getByRole("list")).toBeDefined();
    expect(within(region).getAllByRole("listitem")).toHaveLength(1);
    // The column scrolls: the keyboard reaches it through the links.
    expect(within(region).getByRole("link")).toBeDefined();
  });

  it("says that it is empty, and hides on mobile if it is not chosen", () => {
    render(<BoardColumn column="backlog" items={[]} shownOnMobile={false} />);

    const region = screen.getByRole("region", { name: "Backlog 0" });
    expect(within(region).getByText("No issues here")).toBeDefined();
    expect(region.className).toContain("max-md:hidden");
  });
});
