import { describe, expect, it, vi } from "vitest";
import type { EntityManager } from "@mikro-orm/postgresql";
import { BoardIssueEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/board-issue/board-issue.entity";
import { BoardPullRequestEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/board-pull-request/board-pull-request.entity";
import { BoardMapper } from "@/contexts/board/infrastructure/persistence/mikro-orm/mappers/board/board.mapper";
import { BoardReadMikroOrmRepository } from "./board-read-mikro-orm.repository";

describe("BoardReadMikroOrmRepository", () => {
  const find = vi.fn().mockResolvedValue([]);
  const repository = new BoardReadMikroOrmRepository(
    { fork: () => ({ find }) } as unknown as EntityManager,
    new BoardMapper(),
  );

  it("finds an issue by its id, and nothing when it is not stored", async () => {
    await expect(repository.findIssue("1")).resolves.toBeNull();

    expect(find).toHaveBeenLastCalledWith(BoardIssueEntity, { id: "1" });
  });

  it("finds the open issues and the ones closed since a date", async () => {
    await expect(repository.findIssues(new Date(1))).resolves.toEqual([]);

    expect(find).toHaveBeenLastCalledWith(BoardIssueEntity, {
      $or: [{ closedAt: null }, { closedAt: { $gte: new Date(1) } }],
    });
  });

  it("finds the open pull requests and the ones with the ids", async () => {
    await expect(repository.findPullRequests(["1"])).resolves.toEqual([]);

    expect(find).toHaveBeenLastCalledWith(BoardPullRequestEntity, {
      $or: [{ closedAt: null, mergedAt: null }, { id: { $in: ["1"] } }],
    });
  });
});
