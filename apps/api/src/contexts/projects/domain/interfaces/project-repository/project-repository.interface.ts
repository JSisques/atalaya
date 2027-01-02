/** A repository of the installation. */
export interface IProjectRepository {
  id: string;
  name: string;
  url: string;
  /** Only the active ones are projects. */
  active: boolean;
}
