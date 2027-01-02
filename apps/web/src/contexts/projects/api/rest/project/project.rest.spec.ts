import type { IHttpClient } from "@jsisques/react-kit/http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { findProjects } from "./project.rest";

describe("findProjects", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("gets them all, with the signal", async () => {
    const get = vi.fn().mockResolvedValue({ items: [] });
    const http = { get } as unknown as IHttpClient;
    const { signal } = new AbortController();

    await expect(findProjects({ http }, signal)).resolves.toEqual({
      items: [],
    });

    expect(get).toHaveBeenCalledWith("/v1/projects", { signal });
  });

  it("calls the api under /api by default", async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(async () =>
      Response.json({ items: [] }),
    );
    vi.stubGlobal("fetch", fetch);

    await findProjects({}, new AbortController().signal);

    expect(fetch.mock.calls[0]![0]).toBe("/api/v1/projects");
  });
});
