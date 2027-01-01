import type { IHttpClient } from "@jsisques/react-kit/http";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  activateRepository,
  deactivateRepository,
  findRepositories,
} from "./repository.rest";

const client = (http: object) => ({ http: http as unknown as IHttpClient });

describe("findRepositories", () => {
  it("gets them all, with the signal", async () => {
    const get = vi.fn().mockResolvedValue({ items: [] });
    const { signal } = new AbortController();

    await expect(findRepositories(client({ get }), signal)).resolves.toEqual({
      items: [],
    });

    expect(get).toHaveBeenCalledWith("/v1/repositories", { signal });
  });
});

describe("activateRepository", () => {
  it("puts its activation, with its id encoded", async () => {
    const put = vi.fn().mockResolvedValue(undefined);

    await activateRepository(client({ put }), { id: "a/7" });

    expect(put.mock.calls).toEqual([["/v1/repositories/a%2F7/activation"]]);
  });
});

describe("deactivateRepository", () => {
  it("deletes its activation, with its id encoded", async () => {
    const remove = vi.fn().mockResolvedValue(undefined);

    await deactivateRepository(client({ delete: remove }), { id: "a/7" });

    expect(remove.mock.calls).toEqual([["/v1/repositories/a%2F7/activation"]]);
  });
});

describe("the default client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("calls the api under /api", async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(async () =>
      Response.json({ items: [] }),
    );
    vi.stubGlobal("fetch", fetch);

    await findRepositories({}, new AbortController().signal);

    expect(fetch.mock.calls[0]![0]).toBe("/api/v1/repositories");
  });
});
