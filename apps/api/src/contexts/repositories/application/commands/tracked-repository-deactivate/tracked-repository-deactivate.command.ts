import { Command, convertFields } from "@jsisques/ddd-kit/application";
import { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";
import type { ITrackedRepositoryDeactivateInput } from "./tracked-repository-deactivate.input";
import type { ITrackedRepositoryDeactivateResult } from "./tracked-repository-deactivate.result";

export class TrackedRepositoryDeactivateCommand extends Command<ITrackedRepositoryDeactivateResult> {
  readonly externalId: TrackedRepositoryExternalIdValueObject;

  constructor(input: ITrackedRepositoryDeactivateInput) {
    super();
    const fields = convertFields(input, {
      externalId: (externalId) =>
        new TrackedRepositoryExternalIdValueObject(externalId),
    });
    this.externalId = fields.externalId;
  }
}
