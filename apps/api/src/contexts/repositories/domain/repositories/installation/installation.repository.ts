import type { IRepositoryPrimitives } from "@/contexts/repositories/domain/primitives/repository/repository.primitives";

export const INSTALLATION_REPOSITORY_TOKEN = Symbol(
  "INSTALLATION_REPOSITORY_TOKEN",
);

/** What the installation of the GitHub App sees. */
export interface IInstallationRepository {
  /** Every repository, read at the moment. */
  findAll(): Promise<IRepositoryPrimitives[]>;
}
