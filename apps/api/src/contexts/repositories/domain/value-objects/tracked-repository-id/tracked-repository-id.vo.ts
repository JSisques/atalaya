import { NumberValueObject } from "@jsisques/ddd-kit/domain";

/** The id of the repository in GitHub. */
export class TrackedRepositoryIdValueObject extends NumberValueObject {
  static readonly MIN = 1;
  static readonly MAX = Number.MAX_SAFE_INTEGER;

  declare protected readonly brand: typeof TrackedRepositoryIdValueObject;

  constructor(value: number) {
    super(value, {
      integer: true,
      min: TrackedRepositoryIdValueObject.MIN,
      max: TrackedRepositoryIdValueObject.MAX,
    });
  }
}
