import { defineEntity, p } from "@mikro-orm/core";

/**
 * The releases of the active repositories. `release` is a table of the worker:
 * change it here too when the worker changes it.
 */
export const ProjectReleaseEntity = defineEntity({
  name: "ProjectReleaseEntity",
  expression: `select r.id, r.repository_id, r.tag, r.name, r.prerelease, r.url, r.published_at
    from release r
    join tracked_repository t on t.external_id = r.repository_id and t.active`,
  properties: {
    id: p.text(),
    repositoryId: p.text(),
    tag: p.text(),
    name: p.text().nullable(),
    prerelease: p.boolean(),
    url: p.text(),
    publishedAt: p.datetime(),
  },
});
