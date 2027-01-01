import { DateValueObject } from "@jsisques/ddd-kit/domain";
import type { IPersistenceMapper } from "@jsisques/ddd-kit/infrastructure";
import type { InferEntity } from "@mikro-orm/core";
import { Inject, Injectable } from "@nestjs/common";
import { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";
import { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import { TrackedRepositoryActiveValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-active/tracked-repository-active.vo";
import { TrackedRepositoryViewModel } from "@/contexts/repositories/domain/view-models/tracked-repository/tracked-repository.view-model";
import type { TrackedRepositoryAggregate } from "@/contexts/repositories/domain/aggregates/tracked-repository/tracked-repository.aggregate";
import {
  TRACKED_REPOSITORY_BUILDER_FACTORY_TOKEN,
  type ITrackedRepositoryBuilderFactory,
} from "@/contexts/repositories/domain/builders/tracked-repository/tracked-repository-builder.factory";
import type { TrackedRepositoryEntity } from "@/contexts/repositories/infrastructure/persistence/mikro-orm/entities/tracked-repository/tracked-repository.entity";

type TrackedRepositoryRecord = InferEntity<typeof TrackedRepositoryEntity>;

@Injectable()
export class TrackedRepositoryMapper implements IPersistenceMapper<
  TrackedRepositoryAggregate,
  TrackedRepositoryRecord
> {
  constructor(
    @Inject(TRACKED_REPOSITORY_BUILDER_FACTORY_TOKEN)
    private readonly builder: ITrackedRepositoryBuilderFactory,
  ) {}

  toDomain(record: TrackedRepositoryRecord): TrackedRepositoryAggregate {
    return this.builder
      .create()
      .withId(new TrackedRepositoryIdValueObject(record.id))
      .withExternalId(
        new TrackedRepositoryExternalIdValueObject(record.externalId),
      )
      .withActive(new TrackedRepositoryActiveValueObject(record.active))
      .withCreatedAt(new DateValueObject(record.createdAt))
      .withVersion(record.version)
      .build();
  }

  toPersistence(
    trackedRepository: TrackedRepositoryAggregate,
  ): TrackedRepositoryRecord {
    return {
      id: trackedRepository.id.value,
      externalId: trackedRepository.externalId.value,
      active: trackedRepository.active.value,
      createdAt: trackedRepository.createdAt.value,
      version: trackedRepository.version,
    };
  }

  toViewModel(record: TrackedRepositoryRecord): TrackedRepositoryViewModel {
    return new TrackedRepositoryViewModel({
      id: record.id,
      externalId: record.externalId,
      active: record.active,
      createdAt: record.createdAt,
      version: record.version,
    });
  }
}
