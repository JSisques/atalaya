import { generateUuidV7, UuidValueObject } from "@jsisques/ddd-kit/domain";

export class TrackedRepositoryIdValueObject extends UuidValueObject {
  declare protected readonly brand: typeof TrackedRepositoryIdValueObject;

  constructor(value: string) {
    super(value);
  }

  static generate(): TrackedRepositoryIdValueObject {
    return new TrackedRepositoryIdValueObject(generateUuidV7());
  }
}
