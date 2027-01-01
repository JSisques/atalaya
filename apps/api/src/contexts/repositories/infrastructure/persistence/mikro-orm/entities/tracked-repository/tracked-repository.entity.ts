import { defineEntity, p } from "@mikro-orm/core";

/** The stored shape of a tracked repository; the aggregate carries no ORM metadata. */
export const TrackedRepositoryEntity = defineEntity({
  name: "TrackedRepositoryEntity",
  properties: {
    id: p.uuid().primary(),
    // The id of the repository in GitHub.
    externalId: p.bigint("number").unique(),
    active: p.boolean(),
    createdAt: p.datetime(),
    // Checked by the write repository, not by MikroORM's own `version`.
    version: p.integer(),
  },
});
