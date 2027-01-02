import type { EntityManager } from "@mikro-orm/postgresql";
import { describe, expect, it, vi } from "vitest";
import { IssueMoveEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/issue-move/issue-move.entity";
import { BoardMapper } from "@/contexts/board/infrastructure/persistence/mikro-orm/mappers/board/board.mapper";
import { BoardIssueEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/board-issue/board-issue.entity";
import { BoardMoveWriteMikroOrmRepository } from "./board-move-write-mikro-orm.repository";

describe("BoardMoveWriteMikroOrmRepository", () => {
  it("finds an issue by its id, and nothing when it is not stored", async () => {
    const find = vi.fn().mockResolvedValue([]);
    const repository = new BoardMoveWriteMikroOrmRepository(
      { fork: () => ({ find }) } as unknown as EntityManager,
      new BoardMapper(),
    );

    await expect(repository.findIssue("1")).resolves.toBeNull();

    expect(find).toHaveBeenCalledWith(BoardIssueEntity, { id: "1" });
  });

  it("keeps one move for each issue, in the transaction of the command", async () => {
    const upsert = vi.fn();
    const repository = new BoardMoveWriteMikroOrmRepository(
      { upsert } as unknown as EntityManager,
      new BoardMapper(),
    );
    const move = {
      issueId: "1",
      statusId: "4",
      statusName: "In progress",
      closedAt: null,
      closeReason: null,
      movedAt: new Date(1),
      fromStatusId: null,
      fromClosedAt: null,
    };

    await repository.save(move);

    expect(upsert).toHaveBeenCalledWith(IssueMoveEntity, move);
  });
});
