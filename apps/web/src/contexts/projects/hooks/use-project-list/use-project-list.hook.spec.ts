import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { fakeProjectClient } from "@/contexts/projects/utils/fake-project-client/fake-project-client.util";
import { useProjectList } from "./use-project-list.hook";

describe("useProjectList", () => {
  it("loads the projects", async () => {
    const find = vi.fn().mockResolvedValue({ items: [] });
    const dependencies = fakeProjectClient({ find });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(TestProviders, { dependencies, children });

    const { result } = renderHook(useProjectList, { wrapper });
    await waitFor(() => expect(result.current.data).toEqual({ items: [] }));

    expect(find.mock.calls[0]![0]).toBeInstanceOf(AbortSignal);
  });
});
