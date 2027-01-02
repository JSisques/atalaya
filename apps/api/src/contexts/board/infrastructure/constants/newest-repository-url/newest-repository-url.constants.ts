/**
 * The url of the newest row of each repository: a renamed repository has its
 * current name only in the rows written since then.
 */
export const NEWEST_REPOSITORY_URL = `select distinct on (repository_id) repository_id, url
  from (
    select repository_id, url, opened_at from issue
    union all
    select repository_id, url, opened_at from pull_request
  ) rows
  order by repository_id, opened_at desc`;
