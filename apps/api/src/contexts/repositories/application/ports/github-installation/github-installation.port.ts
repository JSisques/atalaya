import type { IRepositoryPrimitives } from "@/contexts/repositories/domain/primitives/repository/repository.primitives";

export const GITHUB_INSTALLATION_PORT_TOKEN = Symbol(
  "GITHUB_INSTALLATION_PORT_TOKEN",
);

/** What the installation of the GitHub App sees. It stores nothing. */
export interface IGithubInstallationPort {
  /** Every repository, read from GitHub at the moment. */
  findRepositories(): Promise<IRepositoryPrimitives[]>;
}
