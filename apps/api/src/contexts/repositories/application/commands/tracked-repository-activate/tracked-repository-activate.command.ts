import { Command, convertFields } from "@jsisques/ddd-kit/application";
import { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import type { ITrackedRepositoryActivateInput } from "./tracked-repository-activate.input";
import type { ITrackedRepositoryActivateResult } from "./tracked-repository-activate.result";

export class TrackedRepositoryActivateCommand extends Command<ITrackedRepositoryActivateResult> {
  readonly trackedRepositoryId: TrackedRepositoryIdValueObject;

  constructor(input: ITrackedRepositoryActivateInput) {
    super();
    const fields = convertFields(input, {
      id: (id) => new TrackedRepositoryIdValueObject(id),
    });
    this.trackedRepositoryId = fields.id;
  }
}
