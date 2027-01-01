# ADR-0007: The worker owns the event log, and finds by itself what to import

- **Status:** Accepted
- **Date:** 2027-01-01

## Decision

- Only the worker writes the event log of [ADR-0002](0002-events-are-observed-facts.md), in `stored_events`. The webhooks arrive at the API, which will hand them to the worker.
- A webhook only says that something changed. The worker then reads that issue or pull request from GitHub, as the import does, so a fact has the same key and the same data wherever it comes from. The exception is a change of status, which only the webhooks have.
- Nobody tells the worker to start an import. Every minute it looks for the active repositories whose import is not finished.
- There is one type of event, `FACT_OBSERVED`. What happened is in its `kind`, such as `merged` or `labeled`.
- Each issue, pull request, commit, release and tag is a timeline that refuses a fact whose key it already has.
- The history is read with the GraphQL API of GitHub.

## Context

- Each app owns its tables, and none writes those of the other.
- The event store of nestjs-kit does not know that two events are the same fact.
- A webhook does not have the date of the event, only those of the issue. In 236 of 525 closed issues, `closed_at` was 1 to 3 seconds away from the date of the event, so a key built from the webhook would store the closing twice. It also lacks data, such as which pull request closes an issue.
- The lines of a commit are needed for the metrics. REST gives them one commit at a time; GraphQL, for 100 commits in one request.

## Alternatives

- **The API asks for the import with a job on Redis, as scaffold does.** It starts at once, but the API needs Redis, and a job that is lost after the activation is stored leaves the repository without history.
- **The API owns the log.** The webhooks would be stored where they arrive, but the import runs in the worker, which could not write it.
- **One type of event for each thing that happens.** Around twenty more classes, and a new one each time that we read something else from GitHub.
- **A unique index with the key of the fact.** The table belongs to the kit, and the timeline already gives it: two writers of the same version collide, and one tries again.

## Consequences

- An import can take a minute to start.
- The worker reads `tracked_repository`, a table of the API: a change in its columns has to reach the worker too.
- Importing again does not replace the backups of the log: it can hold what GitHub no longer has.
- [#6](https://github.com/JSisques/atalaya/issues/6) has to send the webhooks from the API to the worker, and needs Redis there.
- The keys cannot change: a different key stores the old facts again.
- The changes of status cannot be imported, because GitHub does not keep them. The sync ([#7](https://github.com/JSisques/atalaya/issues/7)) stores the current status, marked as inferred.
- The worker needs the key of the GitHub App.
