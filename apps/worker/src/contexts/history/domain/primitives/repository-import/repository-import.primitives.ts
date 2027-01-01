import type { IImportCollection } from "@/contexts/history/domain/constants/import-collections/import-collections.constants";

export interface IRepositoryImportPrimitives {
  id: string;
  /** The id of the repository in GitHub. */
  externalId: string;
  /** The one that is being read. */
  collection: IImportCollection;
  /** Null on the first page of the collection. */
  cursor: string | null;
  postponedUntil: string | null;
  completedAt: string | null;
  createdAt: string;
}
