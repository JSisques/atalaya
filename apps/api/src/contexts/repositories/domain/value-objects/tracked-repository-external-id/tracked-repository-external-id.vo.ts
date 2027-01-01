import { StringValueObject } from "@jsisques/ddd-kit/domain";

/** The id of the repository where it lives: opaque, not every provider uses numbers. */
export class TrackedRepositoryExternalIdValueObject extends StringValueObject {
  static readonly MAX_LENGTH = 255;

  declare protected readonly brand: typeof TrackedRepositoryExternalIdValueObject;

  constructor(value: string) {
    super(value, {
      maxLength: TrackedRepositoryExternalIdValueObject.MAX_LENGTH,
      // Not blank, and without the NUL characters that PostgreSQL does not store.
      pattern: /^[^\0]*[^\s\0][^\0]*$/,
    });
  }
}
