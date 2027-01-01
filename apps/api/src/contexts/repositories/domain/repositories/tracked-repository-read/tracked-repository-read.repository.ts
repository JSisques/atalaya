import type { IReadRepository } from "@jsisques/ddd-kit/domain";
import type { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import type { TrackedRepositoryViewModel } from "@/contexts/repositories/domain/view-models/tracked-repository/tracked-repository.view-model";

export const TRACKED_REPOSITORY_READ_REPOSITORY_TOKEN = Symbol(
  "TRACKED_REPOSITORY_READ_REPOSITORY_TOKEN",
);

export type ITrackedRepositoryReadRepository = IReadRepository<
  TrackedRepositoryIdValueObject,
  TrackedRepositoryViewModel
>;
