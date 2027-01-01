import { DateValueObject } from "@jsisques/ddd-kit/domain";
import type { InferEntity } from "@mikro-orm/core";
import { Inject, Injectable } from "@nestjs/common";
import type { RepositoryImportAggregate } from "@/contexts/history/domain/aggregates/repository-import/repository-import.aggregate";
import {
  REPOSITORY_IMPORT_BUILDER_FACTORY_TOKEN,
  type IRepositoryImportBuilderFactory,
} from "@/contexts/history/domain/builders/repository-import/repository-import-builder.factory";
import type { IImportCollection } from "@/contexts/history/domain/constants/import-collections/import-collections.constants";
import { RepositoryImportCollectionValueObject } from "@/contexts/history/domain/value-objects/repository-import-collection/repository-import-collection.vo";
import { RepositoryImportCursorValueObject } from "@/contexts/history/domain/value-objects/repository-import-cursor/repository-import-cursor.vo";
import { RepositoryImportExternalIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-external-id/repository-import-external-id.vo";
import { RepositoryImportIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-id/repository-import-id.vo";
import type { RepositoryImportEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/repository-import/repository-import.entity";

type RepositoryImportRecord = InferEntity<typeof RepositoryImportEntity>;

const toDate = (date: Date | null | undefined) =>
  date ? new DateValueObject(date) : null;

/** No view model: nothing reads an import but its own command. */
@Injectable()
export class RepositoryImportMapper {
  constructor(
    @Inject(REPOSITORY_IMPORT_BUILDER_FACTORY_TOKEN)
    private readonly builder: IRepositoryImportBuilderFactory,
  ) {}

  toDomain(record: RepositoryImportRecord): RepositoryImportAggregate {
    return this.builder
      .create()
      .withId(new RepositoryImportIdValueObject(record.id))
      .withExternalId(
        new RepositoryImportExternalIdValueObject(record.externalId),
      )
      .withCollection(
        new RepositoryImportCollectionValueObject(
          record.collection as IImportCollection,
        ),
      )
      .withCursor(
        record.cursor
          ? new RepositoryImportCursorValueObject(record.cursor)
          : null,
      )
      .withPostponedUntil(toDate(record.postponedUntil))
      .withCompletedAt(toDate(record.completedAt))
      .withCreatedAt(new DateValueObject(record.createdAt))
      .withVersion(record.version)
      .build();
  }

  toPersistence(
    repositoryImport: RepositoryImportAggregate,
  ): RepositoryImportRecord {
    return {
      id: repositoryImport.id.value,
      externalId: repositoryImport.externalId.value,
      collection: repositoryImport.collection.value,
      cursor: repositoryImport.cursor?.value ?? null,
      postponedUntil: repositoryImport.postponedUntil?.value ?? null,
      completedAt: repositoryImport.completedAt?.value ?? null,
      createdAt: repositoryImport.createdAt.value,
      version: repositoryImport.version,
    };
  }
}
