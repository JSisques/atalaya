import type { EntityManager } from "@mikro-orm/postgresql";
import { describe, expect, it, vi } from "vitest";
import { IssueCreationEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/issue-creation/issue-creation.entity";
import { IssueRenameEntity } from "@/contexts/board/infrastructure/persistence/mikro-orm/entities/issue-rename/issue-rename.entity";
import { BoardIssueWriteMikroOrmRepository } from "./board-issue-write-mikro-orm.repository";

const upsert = vi.fn();
// A fork with no transaction context commits on its own.
const fork = vi.fn((options?: object) => ({ upsert, options }));
const repository = new BoardIssueWriteMikroOrmRepository({
  fork,
} as unknown as EntityManager);

describe("BoardIssueWriteMikroOrmRepository", () => {
  it("commits a creation outside the transaction of the command", async () => {
    const creation = {
      issueId: "1/issue/2",
      repositoryId: "1",
      number: 2,
      title: "sample",
      url: "https://github.example/acme/sample-app/issues/2",
      openedAt: new Date(1),
      statusId: null,
      statusName: null,
      createdAt: new Date(2),
    };

    await repository.saveCreation(creation);

    expect(fork).toHaveBeenLastCalledWith();
    expect(upsert).toHaveBeenLastCalledWith(IssueCreationEntity, creation);
  });

  it("commits a rename outside the transaction of the command", async () => {
    const rename = {
      issueId: "1",
      title: "second",
      fromTitle: "first",
      renamedAt: new Date(1),
    };

    await repository.saveRename(rename);

    expect(fork).toHaveBeenLastCalledWith();
    expect(upsert).toHaveBeenLastCalledWith(IssueRenameEntity, rename);
  });
});
