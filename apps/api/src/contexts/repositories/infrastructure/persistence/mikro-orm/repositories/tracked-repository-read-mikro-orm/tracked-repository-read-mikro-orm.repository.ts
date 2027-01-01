import { MikroOrmReadRepository } from "@jsisques/nestjs-kit/mikro-orm";
import type { InferEntity } from "@mikro-orm/core";
import { EntityManager } from "@mikro-orm/postgresql";
import { Injectable } from "@nestjs/common";
import type { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import type { TrackedRepositoryViewModel } from "@/contexts/repositories/domain/view-models/tracked-repository/tracked-repository.view-model";
import type { ITrackedRepositoryReadRepository } from "@/contexts/repositories/domain/repositories/tracked-repository-read/tracked-repository-read.repository";
import { TrackedRepositoryEntity } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/entities/tracked-repository/tracked-repository.entity";
import { TrackedRepositoryMapper } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/mappers/tracked-repository/tracked-repository.mapper";

@Injectable()
export class TrackedRepositoryReadMikroOrmRepository
  extends MikroOrmReadRepository<
    TrackedRepositoryIdValueObject,
    InferEntity<typeof TrackedRepositoryEntity>,
    TrackedRepositoryViewModel
  >
  implements ITrackedRepositoryReadRepository
{
  constructor(em: EntityManager, mapper: TrackedRepositoryMapper) {
    super({
      em,
      entity: TrackedRepositoryEntity,
      toView: (record) => mapper.toViewModel(record),
    });
  }
}
