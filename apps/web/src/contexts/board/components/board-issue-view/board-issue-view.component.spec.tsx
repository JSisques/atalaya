import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { Sheet, SheetContent } from "@jsisques/ui-kit";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import type { BoardItemRestResponseDto } from "@/core/api/api.types";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { fakeIssueDetail } from "@/contexts/board/utils/fake-issue-detail/fake-issue-detail.util";
import { BoardIssueView } from "./board-issue-view.component";

const item: BoardItemRestResponseDto = {
  id: "1",
  type: "issue",
  project: "api",
  number: 14,
  title: "Add Badge",
  url: "https://github.example/acme/api/issues/14",
  column: "in-progress",
  status: "In progress",
  closeReason: null,
  draft: false,
  pullRequests: [
    {
      project: "api",
      number: 25,
      title: "The badge",
      url: "https://github.example/acme/api/pull/25",
      state: "open",
    },
  ],
};

const renderView = (
  fakes: Parameters<typeof fakeBoardClient>[0] = {},
  changes: Partial<BoardItemRestResponseDto> = {},
) => {
  const onMove = vi.fn();
  render(
    <TestProviders dependencies={fakeBoardClient(fakes)}>
      <Sheet open>
        <SheetContent closeLabel="Close panel">
          <BoardIssueView item={{ ...item, ...changes }} onMove={onMove} />
        </SheetContent>
      </Sheet>
    </TestProviders>,
  );
  return { onMove, user: userEvent.setup() };
};
const button = (name: string) => screen.queryByRole("button", { name });
const detail = async () =>
  fakeIssueDetail({ description: "<i>first</i>\nsecond" });

describe("BoardIssueView", () => {
  it("shows the issue, its description as plain text and its pull requests", async () => {
    renderView({ detail });

    const description = await screen.findByText(/first/);
    expect(description.textContent).toBe("<i>first</i>\nsecond");
    expect(description.className).toContain("whitespace-pre-wrap");
    expect(screen.getByRole("heading", { name: "Add Badge" })).toBeDefined();
    expect(screen.getByText("api #14")).toBeDefined();
    expect(
      screen.getByRole("link", { name: "Open on GitHub" }).getAttribute("href"),
    ).toBe(item.url);
    expect(
      screen.getByRole("link", { name: "#25 open, pull request on GitHub" }),
    ).toBeDefined();
    expect(screen.getByRole("textbox", { name: "New comment" })).toBeDefined();
  });

  it("says that there is no description", async () => {
    renderView();

    expect(await screen.findByText("No description")).toBeDefined();
  });

  it("says that it is loading, and cannot be edited yet", () => {
    renderView({ detail: () => new Promise(() => {}) });

    expect(
      screen.getByRole("status", { name: "Loading the issue" }),
    ).toBeDefined();
    expect(button("Edit")).toBeNull();
  });

  it("offers to retry when the detail fails", async () => {
    const read = vi
      .fn()
      .mockRejectedValueOnce(
        new ProblemDetailsError({
          type: "about:blank",
          title: "Error",
          status: 404,
          detail: "boom",
          code: "BOARD_ITEM_NOT_FOUND",
        }),
      )
      .mockImplementation(detail);
    const { user } = renderView({ detail: read });

    expect((await screen.findByRole("alert")).textContent).toContain(
      "This issue is no longer on the board.",
    );
    await user.click(button("Try again")!);

    expect(await screen.findByText(/second/)).toBeDefined();
  });

  it("moves the issue with the select of the column", async () => {
    const { onMove, user } = renderView();

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Column" }),
      "In review",
    );

    expect(onMove).toHaveBeenCalledExactlyOnceWith("in-review");
  });

  it("closes it as completed, which is the move to Done", async () => {
    const { onMove, user } = renderView();

    await user.click(button("Close as completed")!);

    expect(onMove).toHaveBeenCalledExactlyOnceWith("done");
  });

  it("does not offer to close a done issue", () => {
    renderView({}, { column: "done" });

    expect(button("Close as completed")).toBeNull();
  });

  it("edits the title and the description, and goes back to Edit", async () => {
    const { user } = renderView({ detail });
    await screen.findByText(/second/);

    await user.click(button("Edit")!);

    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: "Title" }).value,
    ).toBe("Add Badge");
    await user.click(button("Cancel")!);
    expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(button("Edit")));
  });

  it("keeps what is being typed when the detail is read again", async () => {
    let description = "before";
    const read = vi.fn(async () => fakeIssueDetail({ description }));
    const { user } = renderView({ detail: read });
    await screen.findByText("before");
    await user.type(
      screen.getByRole("textbox", { name: "New comment" }),
      "half",
    );
    await user.click(button("Edit")!);
    await user.type(
      screen.getByRole("textbox", { name: "Description" }),
      " mine",
    );

    description = "theirs";
    window.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));

    expect(
      screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Description" })
        .value,
    ).toBe("before mine");
    expect(
      screen.getByRole<HTMLTextAreaElement>("textbox", { name: "New comment" })
        .value,
    ).toBe("half");
  });
});
