import type { IEventBus } from "@jsisques/ddd-kit/application";
import type { MikroOrmUnitOfWork } from "@jsisques/nestjs-kit/mikro-orm";
import type { EntityManager } from "@mikro-orm/postgresql";
import { describe, expect, it, vi } from "vitest";
import { RepositoryImportBuilderFactory } from "@/contexts/history/domain/builders/repository-import/repository-import-builder.factory";
import { RepositoryImportExternalIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-external-id/repository-import-external-id.vo";
import { RepositoryImportMapper } from "@/contexts/history/infrastructure/persistence/mikro-orm/mappers/repository-import/repository-import.mapper";
import { RepositoryImportWriteMikroOrmRepository } from "./repository-import-write-mikro-orm.repository";

// The queries and the writes are proven by test/history.
describe("RepositoryImportWriteMikroOrmRepository", () => {
  const find = vi.fn();
  const findOne = vi.fn();
  const em = {
    fork: () => ({ find, findOne }),
  } as unknown as EntityManager;
  const repository = new RepositoryImportWriteMikroOrmRepository(
    em,
    new RepositoryImportMapper(new RepositoryImportBuilderFactory()),
    {} as MikroOrmUnitOfWork,
    {} as IEventBus,
  );

  it("finds nothing for a repository with no import", async () => {
    findOne.mockResolvedValueOnce(null);

    await expect(
      repository.findByExternalId(
        new RepositoryImportExternalIdValueObject("42"),
      ),
    ).resolves.toBeNull();
  });

  it("gives the id of the next pending repository, or null", async () => {
    find.mockResolvedValueOnce([{ externalId: "42" }]).mockResolvedValue([]);

    const found = await repository.findNextPendingExternalId(
      new Date(),
      new Date(),
    );

    expect(found?.value).toBe("42");
    await expect(
      repository.findNextPendingExternalId(new Date(), new Date()),
    ).resolves.toBeNull();
  });

  it("asks for the unfinished and the old imports, the unfinished first", async () => {
    const now = new Date("2026-01-02T00:00:00Z");
    const completedBefore = new Date("2026-01-01T23:00:00Z");
    find.mockResolvedValueOnce([]);

    await repository.findNextPendingExternalId(now, completedBefore);

    expect(find).toHaveBeenLastCalledWith(
      expect.anything(),
      {
        $and: [
          {
            $or: [
              { completedAt: null },
              { completedAt: { $lte: completedBefore } },
            ],
          },
          {
            $or: [{ postponedUntil: null }, { postponedUntil: { $lte: now } }],
          },
        ],
      },
      {
        orderBy: [{ completedAt: "asc nulls first" }, { trackedAt: "asc" }],
        limit: 1,
      },
    );
  });
});
