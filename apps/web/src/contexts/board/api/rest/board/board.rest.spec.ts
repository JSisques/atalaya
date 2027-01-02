import type { IHttpClient } from "@jsisques/react-kit/http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { findBoard, moveBoardItem } from "./board.rest";

describe("findBoard", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("gets the board, with the signal", async () => {
    const get = vi.fn().mockResolvedValue({ items: [] });
    const { signal } = new AbortController();

    await expect(
      findBoard({ http: { get } as unknown as IHttpClient }, signal),
    ).resolves.toEqual({ items: [] });

    expect(get).toHaveBeenCalledWith("/v1/board", { signal });
  });

  it("calls the api under /api by default", async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(async () =>
      Response.json({ items: [] }),
    );
    vi.stubGlobal("fetch", fetch);

    await findBoard({}, new AbortController().signal);

    expect(fetch.mock.calls[0]![0]).toBe("/api/v1/board");
  });
});

describe("moveBoardItem", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("posts the card and its new column", async () => {
    const post = vi.fn().mockResolvedValue(undefined);

    await moveBoardItem(
      { http: { post } as unknown as IHttpClient },
      { id: "acme/api/1", column: "done" },
    );

    expect(post).toHaveBeenCalledWith("/v1/board/moves", {
      body: { id: "acme/api/1", column: "done" },
    });
  });

  it("calls the api under /api by default, and takes a 204", async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(
      async () => new Response(null, { status: 204 }),
    );
    vi.stubGlobal("fetch", fetch);

    await expect(
      moveBoardItem({}, { id: "1", column: "backlog" }),
    ).resolves.toBeUndefined();

    expect(fetch.mock.calls[0]![0]).toBe("/api/v1/board/moves");
  });
});
