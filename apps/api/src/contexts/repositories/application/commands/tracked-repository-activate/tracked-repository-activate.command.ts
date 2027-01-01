import { Command, convertFields } from "@jsisques/ddd-kit/application";
import { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";
import type { ITrackedRepositoryActivateInput } from "./tracked-repository-activate.input";
import type { ITrackedRepositoryActivateResult } from "./tracked-repository-activate.result";

export class TrackedRepositoryActivateCommand extends Command<ITrackedRepositoryActivateResult> {
  readonly externalId: TrackedRepositoryExternalIdValueObject;

  constructor(input: ITrackedRepositoryActivateInput) {
    super();
    const fields = convertFields(input, {
      externalId: (externalId) =>
        new TrackedRepositoryExternalIdValueObject(externalId),
    });
    this.externalId = fields.externalId;
  }
}
