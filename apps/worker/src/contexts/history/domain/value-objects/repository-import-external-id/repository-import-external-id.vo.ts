import { StringValueObject } from "@jsisques/ddd-kit/domain";

/** The id of the repository in GitHub. */
export class RepositoryImportExternalIdValueObject extends StringValueObject {
  /** The one of the tracked repositories of the api. */
  static readonly MAX_LENGTH = 255;

  declare protected readonly brand: typeof RepositoryImportExternalIdValueObject;

  constructor(value: string) {
    super(value, {
      minLength: 1,
      maxLength: RepositoryImportExternalIdValueObject.MAX_LENGTH,
    });
  }
}
