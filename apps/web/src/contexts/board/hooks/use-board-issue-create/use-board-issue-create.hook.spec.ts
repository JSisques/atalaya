import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { useBoard } from "@/contexts/board/hooks/use-board/use-board.hook";
import { useBoardIssue } from "@/contexts/board/hooks/use-board-issue/use-board-issue.hook";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { fakeIssueDetail } from "@/contexts/board/utils/fake-issue-detail/fake-issue-detail.util";
import { useBoardIssueCreate } from "./use-board-issue-create.hook";

describe("useBoardIssueCreate", () => {
  it("sends the issue, says which one it is and reads the board again", async () => {
    const find = vi.fn(async () => ({ items: [] }));
    const detail = vi.fn(async () => fakeIssueDetail());
    const create = vi.fn(async () => ({
      id: "1/issue/4",
      project: "api",
      number: 4,
    }));
    const dependencies = fakeBoardClient({ find, detail, create });
    const { result } = renderHook(
      () => ({
        board: useBoard(),
        issue: useBoardIssue("1"),
        command: useBoardIssueCreate(),
      }),
      {
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(TestProviders, { dependencies, children }),
      },
    );
    await waitFor(() => expect(result.current.issue.data).toBeDefined());
    await waitFor(() => expect(result.current.board.data).toBeDefined());

    await act(() =>
      result.current.command.mutateAsync({
        repositoryId: "1",
        type: "bug",
        title: "a",
        description: "",
      }),
    );

    expect(create).toHaveBeenCalledExactlyOnceWith({
      repositoryId: "1",
      type: "bug",
      title: "a",
      description: "",
    });
    await waitFor(() => expect(find).toHaveBeenCalledTimes(2));
    expect(detail).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Issue created")).toBeDefined();
    expect(screen.getByText("api #4")).toBeDefined();
  });
});
