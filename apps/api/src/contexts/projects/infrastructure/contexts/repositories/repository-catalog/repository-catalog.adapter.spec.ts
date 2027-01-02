import type { IQueryBus } from "@jsisques/ddd-kit/application";
import { describe, expect, it, vi } from "vitest";
import { RepositoryFindAllQuery } from "@/contexts/repositories/application/queries/repository-find-all/repository-find-all.query";
import { RepositoryCatalogAdapter } from "./repository-catalog.adapter";

const url = "https://github.example/acme/sample-app";
const items = [
  { id: "1", name: "sample-app", url, active: true },
  { id: "2", name: "old-app", url, active: false },
];
const ask = vi.fn().mockResolvedValue({ items });
const adapter = new RepositoryCatalogAdapter({ ask } as unknown as IQueryBus);

describe("RepositoryCatalogAdapter", () => {
  it("finds every repository", async () => {
    await expect(adapter.findAll()).resolves.toEqual(items);

    expect(ask.mock.calls.at(-1)![0]).toBeInstanceOf(RepositoryFindAllQuery);
  });

  it("lets the errors through as they are", async () => {
    const error = new Error("GitHub is down");
    ask.mockRejectedValueOnce(error);

    await expect(adapter.findAll()).rejects.toBe(error);
  });
});
