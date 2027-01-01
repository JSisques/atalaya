import { Command, convertFields } from "@jsisques/ddd-kit/application";
import { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import type { ITrackedRepositoryDeactivateInput } from "./tracked-repository-deactivate.input";
import type { ITrackedRepositoryDeactivateResult } from "./tracked-repository-deactivate.result";

export class TrackedRepositoryDeactivateCommand extends Command<ITrackedRepositoryDeactivateResult> {
  readonly trackedRepositoryId: TrackedRepositoryIdValueObject;

  constructor(input: ITrackedRepositoryDeactivateInput) {
    super();
    const fields = convertFields(input, {
      id: (id) => new TrackedRepositoryIdValueObject(id),
    });
    this.trackedRepositoryId = fields.id;
  }
}
