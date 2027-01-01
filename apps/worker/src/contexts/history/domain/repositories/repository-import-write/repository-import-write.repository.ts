import type { IWriteRepository } from "@jsisques/ddd-kit/domain";
import type { RepositoryImportAggregate } from "@/contexts/history/domain/aggregates/repository-import/repository-import.aggregate";
import type { RepositoryImportExternalIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-external-id/repository-import-external-id.vo";
import type { RepositoryImportIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-id/repository-import-id.vo";

export const REPOSITORY_IMPORT_WRITE_REPOSITORY_TOKEN = Symbol(
  "REPOSITORY_IMPORT_WRITE_REPOSITORY_TOKEN",
);

export interface IRepositoryImportWriteRepository extends IWriteRepository<
  RepositoryImportIdValueObject,
  RepositoryImportAggregate
> {
  findByExternalId(
    externalId: RepositoryImportExternalIdValueObject,
  ): Promise<RepositoryImportAggregate | null>;
  /** The oldest active tracked repository with pages that can be read now. */
  findNextPendingExternalId(
    now: Date,
  ): Promise<RepositoryImportExternalIdValueObject | null>;
}
