import type { IBoardRepository } from "@/contexts/board/domain/interfaces/board-repository/board-repository.interface";

export const REPOSITORY_CATALOG_PORT_TOKEN = Symbol(
  "REPOSITORY_CATALOG_PORT_TOKEN",
);

export interface IRepositoryCatalogPort {
  /** Every repository of the installation. */
  findAll(): Promise<IBoardRepository[]>;
}
