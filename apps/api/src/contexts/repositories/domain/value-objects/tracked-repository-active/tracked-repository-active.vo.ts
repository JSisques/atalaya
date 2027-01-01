import { BooleanValueObject } from "@jsisques/ddd-kit/domain";

export class TrackedRepositoryActiveValueObject extends BooleanValueObject {
  declare protected readonly brand: typeof TrackedRepositoryActiveValueObject;

  constructor(value: boolean) {
    super(value);
  }
}
