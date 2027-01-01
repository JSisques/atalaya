# ADR-0002: Events are facts observed in GitHub, not the source of truth

- **Status:** Accepted
- **Date:** 2026-12-23

## Decision

- Atalaya stores what happened in GitHub as events, and builds every table the dashboard reads from them. A projection can be deleted and rebuilt.
- A write goes to GitHub first. The event is stored when GitHub reports the change.
- Each GitHub entity (an issue, a pull request, a commit) is a stream of the `IEventStore` of ddd-kit.
- A fact has its own key, such as repository + pull request + `merged`. The webhook, the import and the sync build the same key, so the fact is stored once. [ADR-0007](0007-the-worker-owns-the-event-log.md) says how.
- A periodic sync compares GitHub with the stored state and adds what is missing.

## Context

The same fact can arrive by webhook, by import and by sync. `X-GitHub-Delivery` only identifies repeated deliveries of one webhook, so it is not enough. Webhooks also arrive out of order, and failed ones are not retried.

## Consequences

- Events are stored in the order we learn them, not in the order they happened. Projections use the date of the fact, and give the same result in any order.
- A status change found by the sync has no exact time or author. The event says it was inferred.
- The log can hold history that GitHub no longer has, so it needs backups.
