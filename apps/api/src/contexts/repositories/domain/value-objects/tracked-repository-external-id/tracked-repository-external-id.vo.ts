import { NumberValueObject } from "@jsisques/ddd-kit/domain";

/** The id of the repository in GitHub. */
export class TrackedRepositoryExternalIdValueObject extends NumberValueObject {
  static readonly MIN = 1;
  static readonly MAX = Number.MAX_SAFE_INTEGER;

  declare protected readonly brand: typeof TrackedRepositoryExternalIdValueObject;

  constructor(value: number) {
    super(value, {
      integer: true,
      min: TrackedRepositoryExternalIdValueObject.MIN,
      max: TrackedRepositoryExternalIdValueObject.MAX,
    });
  }
}
