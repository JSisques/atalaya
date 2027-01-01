import { describe, expect, it, vi } from "vitest";
import { EntityManager } from "@mikro-orm/postgresql";
import { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import { TrackedRepositoryViewModel } from "@/contexts/repositories/domain/view-models/tracked-repository/tracked-repository.view-model";
import { TrackedRepositoryBuilderFactory } from "@/contexts/repositories/domain/builders/tracked-repository/tracked-repository-builder.factory";
import { TrackedRepositoryEntity } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/entities/tracked-repository/tracked-repository.entity";
import { TrackedRepositoryMapper } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/mappers/tracked-repository/tracked-repository.mapper";
import { TrackedRepositoryReadMikroOrmRepository } from "./tracked-repository-read-mikro-orm.repository";

const id = "01920000-0000-7000-8000-000000000001";
const row = {
  id,
  externalId: "42",
  active: true,
  createdAt: new Date(0),
  version: 1,
};

describe("TrackedRepositoryReadMikroOrmRepository", () => {
  const findOne = vi.fn();
  const fork = {
    findOne,
    getMetadata: () => ({ get: () => ({ primaryKeys: ["id"] }) }),
  };
  const em = {
    isInTransaction: () => false,
    fork: () => fork,
  } as unknown as EntityManager;
  const repository = new TrackedRepositoryReadMikroOrmRepository(
    em,
    new TrackedRepositoryMapper(new TrackedRepositoryBuilderFactory()),
  );

  it("finds the view model of a stored tracked repository, or null", async () => {
    findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...row, toPOJO: () => row });

    await expect(
      repository.findById(new TrackedRepositoryIdValueObject(id)),
    ).resolves.toBeNull();
    const found = await repository.findById(
      new TrackedRepositoryIdValueObject(id),
    );

    expect(found).toBeInstanceOf(TrackedRepositoryViewModel);
    expect(found).toEqual(row);
    expect(findOne.mock.calls[0]!.slice(0, 2)).toEqual([
      TrackedRepositoryEntity,
      { id },
    ]);
  });
});
