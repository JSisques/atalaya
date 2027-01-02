export const REPOSITORY_CATALOG_PORT_TOKEN = Symbol(
  "REPOSITORY_CATALOG_PORT_TOKEN",
);

export interface IRepositoryCatalogPort {
  /** Null when the id is not of an active repository of the installation. */
  findActive(repositoryId: string): Promise<{ url: string } | null>;
}
