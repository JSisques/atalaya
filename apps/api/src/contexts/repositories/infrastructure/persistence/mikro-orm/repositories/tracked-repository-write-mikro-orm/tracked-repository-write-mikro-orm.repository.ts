import type { IEventBus } from "@jsisques/ddd-kit/application";
import { VersionConflictException } from "@jsisques/ddd-kit/domain";
import { EVENT_BUS } from "@jsisques/nestjs-kit/cqrs";
import {
  MikroOrmUnitOfWork,
  MikroOrmWriteRepository,
  UNIT_OF_WORK,
} from "@jsisques/nestjs-kit/mikro-orm";
import {
  type InferEntity,
  UniqueConstraintViolationException,
} from "@mikro-orm/core";
import { EntityManager } from "@mikro-orm/postgresql";
import { Inject, Injectable } from "@nestjs/common";
import type { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";
import { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import type { TrackedRepositoryAggregate } from "@/contexts/repositories/domain/aggregates/tracked-repository/tracked-repository.aggregate";
import type { ITrackedRepositoryWriteRepository } from "@/contexts/repositories/domain/repositories/tracked-repository-write/tracked-repository-write.repository";
import { TrackedRepositoryEntity } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/entities/tracked-repository/tracked-repository.entity";
import { TrackedRepositoryMapper } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/mappers/tracked-repository/tracked-repository.mapper";

@Injectable()
export class TrackedRepositoryWriteMikroOrmRepository
  extends MikroOrmWriteRepository<
    TrackedRepositoryIdValueObject,
    TrackedRepositoryAggregate,
    InferEntity<typeof TrackedRepositoryEntity>
  >
  implements ITrackedRepositoryWriteRepository
{
  constructor(
    private readonly em: EntityManager,
    mapper: TrackedRepositoryMapper,
    @Inject(UNIT_OF_WORK) unitOfWork: MikroOrmUnitOfWork,
    @Inject(EVENT_BUS) eventBus: IEventBus,
  ) {
    super({
      em,
      unitOfWork,
      eventBus,
      entity: TrackedRepositoryEntity,
      mapper,
    });
  }

  async findByExternalId(
    externalId: TrackedRepositoryExternalIdValueObject,
  ): Promise<TrackedRepositoryAggregate | null> {
    // As the kit opens its entity manager: in the transaction of the command,
    // if there is one, and after what it has not written yet.
    if (this.em.isInTransaction()) await this.em.flush();
    const row = await this.em
      .fork({ keepTransactionContext: true })
      .findOne(TrackedRepositoryEntity, { externalId: externalId.value });
    return row && this.findById(new TrackedRepositoryIdValueObject(row.id));
  }

  /**
   * Two first activations of a repository have ids of their own, so only the
   * unique index stops the second one.
   */
  override async save(
    trackedRepository: TrackedRepositoryAggregate,
  ): Promise<void> {
    try {
      await super.save(trackedRepository);
    } catch (error) {
      if (
        error instanceof UniqueConstraintViolationException &&
        "constraint" in error &&
        error.constraint === "tracked_repository_external_id_unique"
      ) {
        // The one that won stored it at version 1.
        throw new VersionConflictException(
          trackedRepository.id.value,
          1,
          trackedRepository.version,
        );
      }
      throw error;
    }
  }
}
