import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { fakeRepositoryClient } from "@/contexts/repositories/utils/fake-repository-client/fake-repository-client.util";
import { useRepositoryList } from "./use-repository-list.hook";

describe("useRepositoryList", () => {
  it("loads the repositories", async () => {
    const find = vi.fn().mockResolvedValue({ items: [] });
    const dependencies = fakeRepositoryClient({ find });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(TestProviders, { dependencies, children });

    const { result } = renderHook(useRepositoryList, { wrapper });
    await waitFor(() => expect(result.current.data).toEqual({ items: [] }));

    expect(find.mock.calls[0]![0]).toBeInstanceOf(AbortSignal);
  });
});
