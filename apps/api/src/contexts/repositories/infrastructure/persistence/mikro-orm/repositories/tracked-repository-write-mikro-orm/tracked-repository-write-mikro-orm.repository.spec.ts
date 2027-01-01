import { describe, expect, it, vi } from "vitest";
import type { IEventBus } from "@jsisques/ddd-kit/application";
import type { MikroOrmUnitOfWork } from "@jsisques/nestjs-kit/mikro-orm";
import { EntityManager } from "@mikro-orm/postgresql";
import { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import { TrackedRepositoryAggregate } from "@/contexts/repositories/domain/aggregates/tracked-repository/tracked-repository.aggregate";
import { TrackedRepositoryBuilderFactory } from "@/contexts/repositories/domain/builders/tracked-repository/tracked-repository-builder.factory";
import { TrackedRepositoryEntity } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/entities/tracked-repository/tracked-repository.entity";
import { TrackedRepositoryMapper } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/mappers/tracked-repository/tracked-repository.mapper";
import { TrackedRepositoryWriteMikroOrmRepository } from "./tracked-repository-write-mikro-orm.repository";

const id = 42;
const row = {
  id,
  active: true,
  createdAt: new Date(0),
  version: 1,
};

// Saving and its version races are proven by test/repositories-rest.
describe("TrackedRepositoryWriteMikroOrmRepository", () => {
  const findOne = vi.fn();
  const fork = {
    findOne,
    getMetadata: () => ({ get: () => ({ primaryKeys: ["id"] }) }),
  };
  const em = {
    isInTransaction: () => false,
    fork: () => fork,
  } as unknown as EntityManager;
  const repository = new TrackedRepositoryWriteMikroOrmRepository(
    em,
    new TrackedRepositoryMapper(new TrackedRepositoryBuilderFactory()),
    {} as MikroOrmUnitOfWork,
    {} as IEventBus,
  );

  it("finds a stored tracked repository at its version, or null", async () => {
    findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...row, toPOJO: () => row });

    await expect(
      repository.findById(new TrackedRepositoryIdValueObject(id)),
    ).resolves.toBe(null);
    const found = await repository.findById(
      new TrackedRepositoryIdValueObject(id),
    );

    expect(found).toBeInstanceOf(TrackedRepositoryAggregate);
    expect(found).toMatchObject({ version: 1 });
    expect(findOne.mock.calls[0]!.slice(0, 2)).toEqual([
      TrackedRepositoryEntity,
      { id },
    ]);
  });
});
