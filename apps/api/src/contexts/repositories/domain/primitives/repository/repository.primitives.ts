/** A repository as the installation of the App sees it. */
export interface IRepositoryPrimitives {
  id: number;
  name: string;
  url: string;
  private: boolean;
  fork: boolean;
  /** Null for one that nothing was pushed to. */
  pushedAt: string | null;
}
