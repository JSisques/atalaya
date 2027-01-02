/** A published release of a repository. */
export interface IProjectRelease {
  repositoryId: string;
  tag: string;
  name: string | null;
  prerelease: boolean;
  url: string;
  publishedAt: Date;
}
