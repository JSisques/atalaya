import { Builder, type DateValueObject } from "@jsisques/ddd-kit/domain";
import { RepositoryImportAggregate } from "@/contexts/history/domain/aggregates/repository-import/repository-import.aggregate";
import type { RepositoryImportCollectionValueObject } from "@/contexts/history/domain/value-objects/repository-import-collection/repository-import-collection.vo";
import type { RepositoryImportCursorValueObject } from "@/contexts/history/domain/value-objects/repository-import-cursor/repository-import-cursor.vo";
import type { RepositoryImportExternalIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-external-id/repository-import-external-id.vo";
import { RepositoryImportIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-id/repository-import-id.vo";

/** Builds new and stored imports. */
export class RepositoryImportBuilder extends Builder<RepositoryImportAggregate> {
  private id?: RepositoryImportIdValueObject;
  private externalId?: RepositoryImportExternalIdValueObject;
  private collection?: RepositoryImportCollectionValueObject;
  private cursor: RepositoryImportCursorValueObject | null = null;
  private postponedUntil: DateValueObject | null = null;
  private completedAt: DateValueObject | null = null;
  private createdAt?: DateValueObject;
  private version?: number;

  withId(id: RepositoryImportIdValueObject): this {
    this.id = id;
    return this;
  }

  withExternalId(externalId: RepositoryImportExternalIdValueObject): this {
    this.externalId = externalId;
    return this;
  }

  withCollection(collection: RepositoryImportCollectionValueObject): this {
    this.collection = collection;
    return this;
  }

  withCursor(cursor: RepositoryImportCursorValueObject | null): this {
    this.cursor = cursor;
    return this;
  }

  withPostponedUntil(postponedUntil: DateValueObject | null): this {
    this.postponedUntil = postponedUntil;
    return this;
  }

  withCompletedAt(completedAt: DateValueObject | null): this {
    this.completedAt = completedAt;
    return this;
  }

  withCreatedAt(createdAt: DateValueObject): this {
    this.createdAt = createdAt;
    return this;
  }

  withVersion(version: number): this {
    this.version = version;
    return this;
  }

  build(): RepositoryImportAggregate {
    this.validate();
    return new RepositoryImportAggregate({
      id: this.id ?? RepositoryImportIdValueObject.generate(),
      externalId: this.externalId!,
      collection: this.collection!,
      cursor: this.cursor,
      postponedUntil: this.postponedUntil,
      completedAt: this.completedAt,
      createdAt: this.createdAt!,
      version: this.version,
    });
  }

  protected requiredFields(): Readonly<Record<string, unknown>> {
    return {
      externalId: this.externalId,
      collection: this.collection,
      createdAt: this.createdAt,
    };
  }
}
