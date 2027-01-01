import type { ITrackedRepositoryPrimitives } from "@/contexts/repositories/domain/primitives/tracked-repository/tracked-repository.primitives";

export type ITrackedRepositoryDeactivateInput = Pick<
  ITrackedRepositoryPrimitives,
  "externalId"
>;
