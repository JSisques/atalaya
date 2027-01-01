import { EnumValueObject } from "@jsisques/ddd-kit/domain";
import {
  IMPORT_COLLECTIONS,
  type IImportCollection,
} from "@/contexts/history/domain/constants/import-collections/import-collections.constants";

export class RepositoryImportCollectionValueObject extends EnumValueObject<IImportCollection> {
  declare protected readonly brand: typeof RepositoryImportCollectionValueObject;

  constructor(value: IImportCollection) {
    super(value, { values: IMPORT_COLLECTIONS });
  }
}
