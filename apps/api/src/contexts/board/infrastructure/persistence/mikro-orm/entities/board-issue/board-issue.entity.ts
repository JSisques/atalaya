import { defineEntity, p } from "@mikro-orm/core";
import { NEWEST_REPOSITORY_URL } from "@/contexts/board/infrastructure/constants/newest-repository-url/newest-repository-url.constants";

/**
 * The issues of the active repositories. `issue` is a table of the worker:
 * change it here too when the worker changes it.
 */
export const BoardIssueEntity = defineEntity({
  name: "BoardIssueEntity",
  expression: `select i.id, i.number, i.title, i.url, n.url as repository_url, i.opened_at,
      i.closed_at, i.close_reason, i.status_id, i.status_name, i.pull_requests
    from issue i
    join tracked_repository t on t.external_id = i.repository_id and t.active
    join (${NEWEST_REPOSITORY_URL}) n on n.repository_id = i.repository_id`,
  properties: {
    id: p.text(),
    number: p.integer(),
    title: p.text(),
    url: p.text(),
    repositoryUrl: p.text(),
    openedAt: p.datetime(),
    closedAt: p.datetime().nullable(),
    closeReason: p.text().nullable(),
    statusId: p.text().nullable(),
    statusName: p.text().nullable(),
    pullRequests: p.array(),
  },
});
