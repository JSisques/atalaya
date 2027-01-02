import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { fakeIssueDetail } from "@/contexts/board/utils/fake-issue-detail/fake-issue-detail.util";
import { useBoardIssue } from "./use-board-issue.hook";

describe("useBoardIssue", () => {
  it("reads the detail of the issue", async () => {
    const detail = vi.fn(async (id: string) => fakeIssueDetail({ id }));
    const dependencies = fakeBoardClient({ detail });
    const { result } = renderHook(() => useBoardIssue("7/issue/3"), {
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(TestProviders, { dependencies, children }),
    });

    await waitFor(() => expect(result.current.data?.id).toBe("7/issue/3"));
    expect(detail).toHaveBeenCalledExactlyOnceWith("7/issue/3");
  });
});
