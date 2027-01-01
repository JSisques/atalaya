export interface ITrackedRepositoryPrimitives {
  id: string;
  /** The id of the repository in GitHub. */
  externalId: string;
  active: boolean;
  createdAt: string;
}
