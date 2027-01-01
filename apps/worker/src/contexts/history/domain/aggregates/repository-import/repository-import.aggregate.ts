import { AggregateRoot, type DateValueObject } from "@jsisques/ddd-kit/domain";
import { IMPORT_COLLECTIONS } from "@/contexts/history/domain/constants/import-collections/import-collections.constants";
import type { IRepositoryImportPrimitives } from "@/contexts/history/domain/primitives/repository-import/repository-import.primitives";
import { RepositoryImportCollectionValueObject } from "@/contexts/history/domain/value-objects/repository-import-collection/repository-import-collection.vo";
import type { RepositoryImportCursorValueObject } from "@/contexts/history/domain/value-objects/repository-import-cursor/repository-import-cursor.vo";
import type { RepositoryImportExternalIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-external-id/repository-import-external-id.vo";
import type { RepositoryImportIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-id/repository-import-id.vo";

export interface IRepositoryImportProps {
  id: RepositoryImportIdValueObject;
  externalId: RepositoryImportExternalIdValueObject;
  collection: RepositoryImportCollectionValueObject;
  cursor: RepositoryImportCursorValueObject | null;
  postponedUntil: DateValueObject | null;
  completedAt: DateValueObject | null;
  createdAt: DateValueObject;
  version?: number;
}

/** How far the import of the history of a repository is. */
export class RepositoryImportAggregate extends AggregateRoot<RepositoryImportIdValueObject> {
  private _collection: RepositoryImportCollectionValueObject;
  private _cursor: RepositoryImportCursorValueObject | null;
  private _postponedUntil: DateValueObject | null;
  private _completedAt: DateValueObject | null;
  readonly externalId: RepositoryImportExternalIdValueObject;
  readonly createdAt: DateValueObject;

  /** Only `RepositoryImportBuilder` calls it. */
  constructor(props: IRepositoryImportProps) {
    super(props.id, props.version);
    this.externalId = props.externalId;
    this._collection = props.collection;
    this._cursor = props.cursor;
    this._postponedUntil = props.postponedUntil;
    this._completedAt = props.completedAt;
    this.createdAt = props.createdAt;
  }

  get collection(): RepositoryImportCollectionValueObject {
    return this._collection;
  }

  get cursor(): RepositoryImportCursorValueObject | null {
    return this._cursor;
  }

  get postponedUntil(): DateValueObject | null {
    return this._postponedUntil;
  }

  get completedAt(): DateValueObject | null {
    return this._completedAt;
  }

  /** A page was read: to the next one, else to the next collection. */
  advance(
    nextCursor: RepositoryImportCursorValueObject | null,
    now: DateValueObject,
  ): void {
    this._postponedUntil = null;
    this._cursor = nextCursor;
    if (nextCursor) return;
    const next =
      IMPORT_COLLECTIONS[
        IMPORT_COLLECTIONS.indexOf(this._collection.value) + 1
      ];
    if (next) {
      this._collection = new RepositoryImportCollectionValueObject(next);
    } else {
      this._completedAt = now;
    }
  }

  /** Back to the first page, to read the whole history again. */
  restart(): void {
    this._collection = new RepositoryImportCollectionValueObject(
      IMPORT_COLLECTIONS[0],
    );
    this._cursor = null;
    this._postponedUntil = null;
    this._completedAt = null;
  }

  postpone(until: DateValueObject): void {
    this._postponedUntil = until;
  }

  toPrimitives(): IRepositoryImportPrimitives {
    return {
      id: this.id.value,
      externalId: this.externalId.value,
      collection: this._collection.value,
      cursor: this._cursor?.value ?? null,
      postponedUntil: this._postponedUntil?.toPrimitives() ?? null,
      completedAt: this._completedAt?.toPrimitives() ?? null,
      createdAt: this.createdAt.toPrimitives(),
    };
  }
}
