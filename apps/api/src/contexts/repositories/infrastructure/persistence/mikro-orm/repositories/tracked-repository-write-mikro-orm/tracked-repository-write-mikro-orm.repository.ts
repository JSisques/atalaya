import type { IEventBus } from "@jsisques/ddd-kit/application";
import { EVENT_BUS } from "@jsisques/nestjs-kit/cqrs";
import {
  MikroOrmUnitOfWork,
  MikroOrmWriteRepository,
  UNIT_OF_WORK,
} from "@jsisques/nestjs-kit/mikro-orm";
import type { InferEntity } from "@mikro-orm/core";
import { EntityManager } from "@mikro-orm/postgresql";
import { Inject, Injectable } from "@nestjs/common";
import type { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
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
    em: EntityManager,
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
}
