export interface ITrackedRepositoryPrimitives {
  id: string;
  /** The id of the repository in GitHub. */
  externalId: number;
  active: boolean;
  createdAt: string;
}
