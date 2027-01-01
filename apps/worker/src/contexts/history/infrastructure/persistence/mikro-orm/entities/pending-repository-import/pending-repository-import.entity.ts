import { defineEntity, p } from "@mikro-orm/core";

/**
 * The active repositories of the api, with their import. `tracked_repository`
 * is a table of the api: change it here too when the api changes it.
 */
export const PendingRepositoryImportEntity = defineEntity({
  name: "PendingRepositoryImportEntity",
  expression: `select t.external_id, t.created_at as tracked_at, i.postponed_until, i.completed_at
    from tracked_repository t
    left join repository_import i on i.external_id = t.external_id
    where t.active`,
  properties: {
    externalId: p.string(),
    trackedAt: p.datetime(),
    postponedUntil: p.datetime().nullable(),
    completedAt: p.datetime().nullable(),
  },
});
