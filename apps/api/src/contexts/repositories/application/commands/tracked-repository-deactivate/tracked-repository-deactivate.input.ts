import type { ITrackedRepositoryPrimitives } from "@/contexts/repositories/domain/primitives/tracked-repository/tracked-repository.primitives";

export interface ITrackedRepositoryDeactivateInput {
  /** The id of the repository in GitHub, as the request names it. */
  id: ITrackedRepositoryPrimitives["externalId"];
}
