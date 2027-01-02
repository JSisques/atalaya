import { defineEntity, p } from "@mikro-orm/core";
import { NEWEST_REPOSITORY_URL } from "@/contexts/board/infrastructure/constants/newest-repository-url/newest-repository-url.constants";

/**
 * The pull requests of the active repositories. `pull_request` is a table of the
 * worker: change it here too when the worker changes it.
 */
export const BoardPullRequestEntity = defineEntity({
  name: "BoardPullRequestEntity",
  expression: `select r.id, r.number, r.title, r.url, n.url as repository_url, r.opened_at,
      r.draft, r.closed_at, r.merged_at, r.labels
    from pull_request r
    join tracked_repository t on t.external_id = r.repository_id and t.active
    join (${NEWEST_REPOSITORY_URL}) n on n.repository_id = r.repository_id`,
  properties: {
    id: p.text(),
    number: p.integer(),
    title: p.text(),
    url: p.text(),
    repositoryUrl: p.text(),
    openedAt: p.datetime(),
    draft: p.boolean(),
    closedAt: p.datetime().nullable(),
    mergedAt: p.datetime().nullable(),
    labels: p.array(),
  },
});
