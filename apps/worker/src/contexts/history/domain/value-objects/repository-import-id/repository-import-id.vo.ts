import { generateUuidV7, UuidValueObject } from "@jsisques/ddd-kit/domain";

export class RepositoryImportIdValueObject extends UuidValueObject {
  declare protected readonly brand: typeof RepositoryImportIdValueObject;

  constructor(value: string) {
    super(value);
  }

  static generate(): RepositoryImportIdValueObject {
    return new RepositoryImportIdValueObject(generateUuidV7());
  }
}
