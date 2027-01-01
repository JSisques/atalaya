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
import type { RepositoryImportAggregate } from "@/contexts/history/domain/aggregates/repository-import/repository-import.aggregate";
import type { IRepositoryImportWriteRepository } from "@/contexts/history/domain/repositories/repository-import-write/repository-import-write.repository";
import { RepositoryImportExternalIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-external-id/repository-import-external-id.vo";
import { RepositoryImportIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-id/repository-import-id.vo";
import { PendingRepositoryImportEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/pending-repository-import/pending-repository-import.entity";
import { RepositoryImportEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/repository-import/repository-import.entity";
import { RepositoryImportMapper } from "@/contexts/history/infrastructure/persistence/mikro-orm/mappers/repository-import/repository-import.mapper";

@Injectable()
export class RepositoryImportWriteMikroOrmRepository
  extends MikroOrmWriteRepository<
    RepositoryImportIdValueObject,
    RepositoryImportAggregate,
    InferEntity<typeof RepositoryImportEntity>
  >
  implements IRepositoryImportWriteRepository
{
  constructor(
    private readonly em: EntityManager,
    mapper: RepositoryImportMapper,
    @Inject(UNIT_OF_WORK) unitOfWork: MikroOrmUnitOfWork,
    @Inject(EVENT_BUS) eventBus: IEventBus,
  ) {
    super({
      em,
      unitOfWork,
      eventBus,
      entity: RepositoryImportEntity,
      mapper: {
        toDomain: (record) => mapper.toDomain(record),
        toPersistence: (aggregate) => mapper.toPersistence(aggregate),
      },
    });
  }

  async findByExternalId(
    externalId: RepositoryImportExternalIdValueObject,
  ): Promise<RepositoryImportAggregate | null> {
    // As the kit opens its entity manager: in the transaction of the command.
    const row = await this.em
      .fork({ keepTransactionContext: true })
      .findOne(RepositoryImportEntity, { externalId: externalId.value });
    return row && this.findById(new RepositoryImportIdValueObject(row.id));
  }

  async findNextPendingExternalId(
    now: Date,
    completedBefore: Date,
  ): Promise<RepositoryImportExternalIdValueObject | null> {
    const [row] = await this.em.fork({ keepTransactionContext: true }).find(
      PendingRepositoryImportEntity,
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
    return row
      ? new RepositoryImportExternalIdValueObject(row.externalId)
      : null;
  }
}
