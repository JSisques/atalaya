import type { IQueryBus } from "@jsisques/ddd-kit/application";
import { describe, expect, it, vi } from "vitest";
import { RepositoryFindAllQuery } from "@/contexts/repositories/application/queries/repository-find-all/repository-find-all.query";
import { GithubIssueFailedException } from "@/contexts/board/domain/exceptions/github-issue-failed/github-issue-failed.exception";
import { RepositoryCatalogAdapter } from "./repository-catalog.adapter";

const url = "https://github.example/acme/sample-app";
const ask = vi.fn().mockResolvedValue({
  items: [
    { id: "1", url, active: true },
    { id: "2", url, active: false },
  ],
});
const adapter = new RepositoryCatalogAdapter({ ask } as unknown as IQueryBus);

describe("RepositoryCatalogAdapter", () => {
  it.each([
    ["1", { url }],
    ["2", null],
    ["3", null],
  ])("finds the active repository %s", async (id, found) => {
    await expect(adapter.findActive(id)).resolves.toEqual(found);

    expect(ask.mock.calls.at(-1)![0]).toBeInstanceOf(RepositoryFindAllQuery);
  });

  it("says that it failed when the list cannot be read", async () => {
    ask.mockRejectedValueOnce(new Error("GitHub is down"));

    await expect(adapter.findActive("1")).rejects.toThrow(
      GithubIssueFailedException,
    );
  });
});
