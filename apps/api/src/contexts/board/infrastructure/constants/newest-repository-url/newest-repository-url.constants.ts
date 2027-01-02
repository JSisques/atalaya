/**
 * The url of the newest row of each repository: a renamed repository has its
 * current name only in the rows written since then. The issues made from the
 * board count while the board shows them.
 */
export const NEWEST_REPOSITORY_URL = `select distinct on (repository_id) repository_id, url
  from (
    select repository_id, url, opened_at from issue
    union all
    select repository_id, url, opened_at from pull_request
    union all
    select repository_id, url, opened_at from issue_creation c
      where c.created_at > now() - interval '2 hours'
        and not exists (select 1 from issue x where x.id = c.issue_id)
  ) rows
  order by repository_id, opened_at desc`;
