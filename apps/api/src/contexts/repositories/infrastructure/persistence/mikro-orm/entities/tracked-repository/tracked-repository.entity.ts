import { defineEntity, p } from "@mikro-orm/core";

/** The stored shape of a tracked repository; the aggregate carries no ORM metadata. */
export const TrackedRepositoryEntity = defineEntity({
  name: "TrackedRepositoryEntity",
  properties: {
    // The id of the repository in GitHub, which the database does not give.
    id: p.bigint("number").primary().autoincrement(false),
    active: p.boolean(),
    createdAt: p.datetime(),
    // Checked by the write repository, not by MikroORM's own `version`.
    version: p.integer(),
  },
});
