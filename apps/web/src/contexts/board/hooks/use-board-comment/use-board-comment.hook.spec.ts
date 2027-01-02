import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { useBoard } from "@/contexts/board/hooks/use-board/use-board.hook";
import { useBoardIssue } from "@/contexts/board/hooks/use-board-issue/use-board-issue.hook";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { fakeIssueDetail } from "@/contexts/board/utils/fake-issue-detail/fake-issue-detail.util";
import { useBoardComment } from "./use-board-comment.hook";

describe("useBoardComment", () => {
  it("sends the comment, and reads the detail again", async () => {
    const find = vi.fn(async () => ({ items: [] }));
    const detail = vi.fn(async () => fakeIssueDetail());
    const comment = vi.fn(async () => ({
      id: "1/issue/4",
      project: "api",
      number: 4,
    }));
    const dependencies = fakeBoardClient({ find, detail, comment });
    const { result } = renderHook(
      () => ({
        board: useBoard(),
        issue: useBoardIssue("1"),
        command: useBoardComment(),
      }),
      {
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(TestProviders, { dependencies, children }),
      },
    );
    await waitFor(() => expect(result.current.issue.data).toBeDefined());
    await waitFor(() => expect(result.current.board.data).toBeDefined());

    await act(() =>
      result.current.command.mutateAsync({ id: "1", body: "Hi" }),
    );

    expect(comment).toHaveBeenCalledExactlyOnceWith({ id: "1", body: "Hi" });
    await waitFor(() => expect(find).toHaveBeenCalledTimes(1));
    expect(detail).toHaveBeenCalledTimes(2);
  });
});
