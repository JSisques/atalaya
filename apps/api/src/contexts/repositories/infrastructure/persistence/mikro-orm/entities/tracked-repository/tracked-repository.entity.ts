import { defineEntity, p } from "@mikro-orm/core";
import { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";

/** The stored shape of a tracked repository; the aggregate carries no ORM metadata. */
export const TrackedRepositoryEntity = defineEntity({
  name: "TrackedRepositoryEntity",
  properties: {
    id: p.uuid().primary(),
    // The id of the repository in GitHub.
    externalId: p
      .string()
      .length(TrackedRepositoryExternalIdValueObject.MAX_LENGTH)
      .unique(),
    active: p.boolean(),
    createdAt: p.datetime(),
    // Checked by the write repository, not by MikroORM's own `version`.
    version: p.integer(),
  },
});
