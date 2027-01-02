import type { IProjectRepository } from "@/contexts/projects/domain/interfaces/project-repository/project-repository.interface";

export const REPOSITORY_CATALOG_PORT_TOKEN = Symbol(
  "REPOSITORY_CATALOG_PORT_TOKEN",
);

export interface IRepositoryCatalogPort {
  /** Every repository of the installation. */
  findAll(): Promise<IProjectRepository[]>;
}
