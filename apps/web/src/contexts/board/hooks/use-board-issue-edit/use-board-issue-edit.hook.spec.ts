import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { useBoard } from "@/contexts/board/hooks/use-board/use-board.hook";
import { useBoardIssue } from "@/contexts/board/hooks/use-board-issue/use-board-issue.hook";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { fakeIssueDetail } from "@/contexts/board/utils/fake-issue-detail/fake-issue-detail.util";
import { useBoardIssueEdit } from "./use-board-issue-edit.hook";

describe("useBoardIssueEdit", () => {
  it("saves the changes, and reads the board and the detail again", async () => {
    const find = vi.fn(async () => ({ items: [] }));
    const detail = vi.fn(async () => fakeIssueDetail());
    const edit = vi.fn(async () => ({
      id: "1/issue/4",
      project: "api",
      number: 4,
    }));
    const dependencies = fakeBoardClient({ find, detail, edit });
    const { result } = renderHook(
      () => ({
        board: useBoard(),
        issue: useBoardIssue("1"),
        command: useBoardIssueEdit(),
      }),
      {
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(TestProviders, { dependencies, children }),
      },
    );
    await waitFor(() => expect(result.current.issue.data).toBeDefined());
    await waitFor(() => expect(result.current.board.data).toBeDefined());

    await act(() =>
      result.current.command.mutateAsync({ id: "1", title: "New" }),
    );

    expect(edit).toHaveBeenCalledExactlyOnceWith({ id: "1", title: "New" });
    await waitFor(() => expect(find).toHaveBeenCalledTimes(2));
    expect(detail).toHaveBeenCalledTimes(2);
    expect(await screen.findByText("Issue updated")).toBeDefined();
  });
});
