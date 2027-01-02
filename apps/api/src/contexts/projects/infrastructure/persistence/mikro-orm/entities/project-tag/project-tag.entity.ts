import { defineEntity, p } from "@mikro-orm/core";

/**
 * The tags of the active repositories. `tag` is a table of the worker: change
 * it here too when the worker changes it.
 */
export const ProjectTagEntity = defineEntity({
  name: "ProjectTagEntity",
  expression: `select g.id, g.repository_id, g.name, g.tagged_at
    from tag g
    join tracked_repository t on t.external_id = g.repository_id and t.active`,
  properties: {
    id: p.text(),
    repositoryId: p.text(),
    name: p.text(),
    taggedAt: p.datetime(),
  },
});
