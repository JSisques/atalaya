import { defineEntity, p } from "@mikro-orm/core";
import { NEWEST_REPOSITORY_URL } from "@/contexts/board/infrastructure/constants/newest-repository-url/newest-repository-url.constants";

/**
 * The issues of the active repositories. `issue` is a table of the worker:
 * change it here too when the worker changes it.
 *
 * A move of the api wins over the row of the worker while that row says what it
 * said at the move, and for 2 hours at most: an issue that came back in GitHub
 * to what it was would else show the move for ever, and the worker reads every
 * hour.
 *
 * In the same way, an issue made from the board is shown while `issue` has no row
 * with its id, and a new title wins while the row has the one that it had. Both
 * for 2 hours at most.
 */
export const BoardIssueEntity = defineEntity({
  name: "BoardIssueEntity",
  expression: `select i.id, i.number, coalesce(r.title, i.title) as title, i.url, n.url as repository_url, i.opened_at,
      case when m.issue_id is null then i.closed_at else m.closed_at end as closed_at,
      case when m.issue_id is null then i.close_reason else m.close_reason end as close_reason,
      case when m.issue_id is null then i.status_id else m.status_id end as status_id,
      case when m.issue_id is null then i.status_name else m.status_name end as status_name,
      i.pull_requests, i.status_id as worker_status_id, i.closed_at as worker_closed_at,
      i.title as worker_title
    from (
      select id, repository_id, number, title, url, opened_at, closed_at, close_reason,
          status_id, status_name, pull_requests
        from issue
      union all
      select c.issue_id, c.repository_id, c.number, c.title, c.url, c.opened_at, null, null,
          c.status_id, c.status_name, '{}'::text[]
        from issue_creation c
        where c.created_at > now() - interval '2 hours'
          and not exists (select 1 from issue x where x.id = c.issue_id)
    ) i
    left join issue_rename r on r.issue_id = i.id
      and r.from_title = i.title
      and r.renamed_at > now() - interval '2 hours'
    left join issue_move m on m.issue_id = i.id
      and m.from_status_id is not distinct from i.status_id
      and m.from_closed_at is not distinct from i.closed_at
      and m.moved_at > now() - interval '2 hours'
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
    workerStatusId: p.text().nullable(),
    workerClosedAt: p.datetime().nullable(),
    workerTitle: p.text(),
  },
});
