import { StringValueObject } from "@jsisques/ddd-kit/domain";

/** Where the next page starts. Only GitHub reads it. */
export class RepositoryImportCursorValueObject extends StringValueObject {
  declare protected readonly brand: typeof RepositoryImportCursorValueObject;

  constructor(value: string) {
    super(value, { minLength: 1 });
  }
}
