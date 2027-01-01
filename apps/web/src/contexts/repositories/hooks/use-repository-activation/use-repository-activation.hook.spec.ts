import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { fakeRepositoryClient } from "@/contexts/repositories/utils/fake-repository-client/fake-repository-client.util";
import { useRepositoryList } from "@/contexts/repositories/hooks/use-repository-list/use-repository-list.hook";
import { useRepositoryActivation } from "./use-repository-activation.hook";

describe("useRepositoryActivation", () => {
  it.each([
    { active: true, called: "activate" },
    { active: false, called: "deactivate" },
  ])(
    "sends $called and changes the list, without reading it again",
    async ({ active, called }) => {
      const items = [
        { id: "7", active: !active },
        { id: "8", active: !active },
      ];
      const calls = {
        find: vi.fn(async () => ({ items })),
        activate: vi.fn(),
        deactivate: vi.fn(),
      };
      const dependencies = fakeRepositoryClient(calls);
      const wrapper = ({ children }: { children: ReactNode }) =>
        createElement(TestProviders, { dependencies, children });
      const { result } = renderHook(
        () => ({
          command: useRepositoryActivation(),
          list: useRepositoryList(),
        }),
        { wrapper },
      );
      await waitFor(() => expect(result.current.list.data).toBeDefined());

      await act(() => result.current.command.mutateAsync({ id: "7", active }));

      expect(calls[called as "activate" | "deactivate"].mock.calls).toEqual([
        ["7"],
      ]);
      await waitFor(() =>
        expect(result.current.list.data).toEqual({
          items: [
            { id: "7", active },
            { id: "8", active: !active },
          ],
        }),
      );
      expect(calls.find).toHaveBeenCalledTimes(1);
    },
  );
});
