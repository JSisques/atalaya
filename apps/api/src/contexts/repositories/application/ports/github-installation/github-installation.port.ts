export const GITHUB_INSTALLATION_PORT_TOKEN = Symbol(
  "GITHUB_INSTALLATION_PORT_TOKEN",
);

/** A repository as GitHub gives it. */
export interface IGithubInstallationPortResult {
  id: string;
  name: string;
  url: string;
  private: boolean;
  fork: boolean;
  /** Null for one that nothing was pushed to. */
  pushedAt: string | null;
}

/** What the installation of the GitHub App sees. It stores nothing. */
export interface IGithubInstallationPort {
  /** Every repository, read from GitHub at the moment. */
  findRepositories(): Promise<IGithubInstallationPortResult[]>;
}
