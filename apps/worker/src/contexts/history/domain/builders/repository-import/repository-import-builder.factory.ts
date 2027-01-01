import type { IBuilderFactory } from "@jsisques/ddd-kit/domain";
import { RepositoryImportBuilder } from "./repository-import.builder";

export const REPOSITORY_IMPORT_BUILDER_FACTORY_TOKEN = Symbol(
  "REPOSITORY_IMPORT_BUILDER_FACTORY_TOKEN",
);

export type IRepositoryImportBuilderFactory =
  IBuilderFactory<RepositoryImportBuilder>;

export class RepositoryImportBuilderFactory implements IRepositoryImportBuilderFactory {
  create(): RepositoryImportBuilder {
    return new RepositoryImportBuilder();
  }
}
