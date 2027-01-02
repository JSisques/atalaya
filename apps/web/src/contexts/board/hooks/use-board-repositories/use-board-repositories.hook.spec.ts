import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { useBoardRepositories } from "./use-board-repositories.hook";

describe("useBoardRepositories", () => {
  it("reads the repositories", async () => {
    const repositories = vi.fn(async () => ({ items: [] }));
    const dependencies = fakeBoardClient({ repositories });
    const { result } = renderHook(() => useBoardRepositories(), {
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(TestProviders, { dependencies, children }),
    });

    await waitFor(() => expect(result.current.data).toEqual({ items: [] }));
    expect(repositories).toHaveBeenCalledOnce();
  });
});
