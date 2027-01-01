import { describe, expect, it, vi } from "vitest";
import type { IEventBus } from "@jsisques/ddd-kit/application";
import { VersionConflictException } from "@jsisques/ddd-kit/domain";
import {
  MikroOrmWriteRepository,
  type MikroOrmUnitOfWork,
} from "@jsisques/nestjs-kit/mikro-orm";
import { UniqueConstraintViolationException } from "@mikro-orm/core";
import { EntityManager } from "@mikro-orm/postgresql";
import { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";
import { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import { TrackedRepositoryAggregate } from "@/contexts/repositories/domain/aggregates/tracked-repository/tracked-repository.aggregate";
import { TrackedRepositoryBuilderFactory } from "@/contexts/repositories/domain/builders/tracked-repository/tracked-repository-builder.factory";
import { TrackedRepositoryEntity } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/entities/tracked-repository/tracked-repository.entity";
import { TrackedRepositoryMapper } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/mappers/tracked-repository/tracked-repository.mapper";
import { TrackedRepositoryWriteMikroOrmRepository } from "./tracked-repository-write-mikro-orm.repository";

const id = "01920000-0000-7000-8000-000000000001";
const row = {
  id,
  externalId: "42",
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
  const isInTransaction = vi.fn(() => false);
  const flush = vi.fn();
  const forked = vi.fn<(options?: object) => typeof fork>(() => fork);
  const em = {
    isInTransaction,
    flush,
    fork: forked,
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

  it("finds by the id in GitHub, in the running transaction", async () => {
    const externalId = new TrackedRepositoryExternalIdValueObject("42");
    findOne.mockReset().mockResolvedValueOnce(null);
    await expect(repository.findByExternalId(externalId)).resolves.toBeNull();

    isInTransaction.mockReturnValue(true);
    findOne.mockResolvedValue({ ...row, toPOJO: () => row });
    const found = await repository.findByExternalId(externalId);
    isInTransaction.mockReturnValue(false);

    expect(found?.toPrimitives()).toMatchObject({ id, externalId: "42" });
    expect(found).toMatchObject({ version: 1 });
    expect(findOne.mock.calls[1]!.slice(0, 2)).toEqual([
      TrackedRepositoryEntity,
      { externalId: "42" },
    ]);
    expect(flush).toHaveBeenCalled();
    expect(forked).toHaveBeenCalledWith({ keepTransactionContext: true });
  });

  const duplicate = (constraint: string) =>
    new UniqueConstraintViolationException(
      Object.assign(new Error("duplicate key"), { constraint }),
    );
  const aggregate = new TrackedRepositoryMapper(
    new TrackedRepositoryBuilderFactory(),
  ).toDomain({ ...row, version: 0 });

  it("answers a version conflict when another one stored that id in GitHub", async () => {
    const save = vi
      .spyOn(MikroOrmWriteRepository.prototype, "save")
      .mockRejectedValueOnce(
        duplicate("tracked_repository_external_id_unique"),
      );

    await expect(repository.save(aggregate)).rejects.toThrow(
      VersionConflictException,
    );
    save.mockRestore();
  });

  it.each([duplicate("tracked_repository_pkey"), new Error("down")])(
    "lets any other error through: %s",
    async (error) => {
      const save = vi
        .spyOn(MikroOrmWriteRepository.prototype, "save")
        .mockRejectedValueOnce(error);

      await expect(repository.save(aggregate)).rejects.toBe(error);
      save.mockRestore();
    },
  );
});
