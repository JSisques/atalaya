import type { IWriteRepository } from "@jsisques/ddd-kit/domain";
import type { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";
import type { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import type { TrackedRepositoryAggregate } from "@/contexts/repositories/domain/aggregates/tracked-repository/tracked-repository.aggregate";

export const TRACKED_REPOSITORY_WRITE_REPOSITORY_TOKEN = Symbol(
  "TRACKED_REPOSITORY_WRITE_REPOSITORY_TOKEN",
);

export interface ITrackedRepositoryWriteRepository extends IWriteRepository<
  TrackedRepositoryIdValueObject,
  TrackedRepositoryAggregate
> {
  findByExternalId(
    externalId: TrackedRepositoryExternalIdValueObject,
  ): Promise<TrackedRepositoryAggregate | null>;
}
