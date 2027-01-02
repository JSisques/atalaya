import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { useBoard } from "@/contexts/board/hooks/use-board/use-board.hook";
import { useBoardMove } from "@/contexts/board/hooks/use-board-move/use-board-move.hook";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { useBoardReload } from "./use-board-reload.hook";

const card = {
  id: "1",
  type: "issue" as const,
  project: "api",
  number: 1,
  title: "a",
  url: "https://github.example/acme/api/issues/1",
  column: "backlog" as const,
  status: null,
  closeReason: null,
  draft: false,
  pullRequests: [],
};

describe("useBoardReload", () => {
  it("reads the board again, but not while a card is moving", async () => {
    const find = vi.fn(async () => ({ items: [card] }));
    const dependencies = fakeBoardClient({
      find,
      move: () => new Promise(() => {}),
    });
    const { result } = renderHook(
      () => ({
        board: useBoard(),
        move: useBoardMove(),
        reload: useBoardReload(),
      }),
      {
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(TestProviders, { dependencies, children }),
      },
    );
    await waitFor(() => expect(result.current.board.data).toBeDefined());

    act(() => result.current.reload());
    await waitFor(() => expect(find).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.board.isFetching).toBe(false));

    act(() => result.current.move.mutate({ item: card, column: "done" }));
    await waitFor(() => expect(result.current.move.isPending).toBe(true));
    act(() => result.current.reload());

    expect(find).toHaveBeenCalledTimes(2);
  });
});
