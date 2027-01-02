import type { IHttpClient } from "@jsisques/react-kit/http";
import { describe, expect, it, vi } from "vitest";
import { findBoardRepositories } from "./board-repository.rest";

describe("findBoardRepositories", () => {
  it("reads the repositories", async () => {
    const get = vi.fn().mockResolvedValue({ items: [] });
    const { signal } = new AbortController();

    await expect(
      findBoardRepositories(
        { http: { get } as unknown as IHttpClient },
        signal,
      ),
    ).resolves.toEqual({ items: [] });

    expect(get).toHaveBeenCalledExactlyOnceWith("/v1/repositories", { signal });
  });
});
