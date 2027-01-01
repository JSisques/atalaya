# ADR-0008: The sync reads the whole history again

- **Status:** Accepted
- **Date:** 2027-01-01

## Decision

- One hour after the import of a repository finished, the worker runs it again, from the first page.
- The facts that it already has are not stored again ([ADR-0007](0007-the-worker-owns-the-event-log.md)).
- It also reads the current status of each issue. When it is not the last known one, it stores a change of status marked as inferred.

## Context

- A webhook can be lost, for example while Atalaya is stopped.
- GitHub does not always change the `updatedAt` of an issue or a pull request for links made by hand, dependencies and references.
- Measured in the account of the owner: of 32 links made by hand, seen from issues, one was 72 days later than the `updatedAt` of its issue. Of 73 dependencies, 39 were later than it.
- There are about 2,700 issues and pull requests in total, and one page costs 1 point of the 5,000 that GitHub gives each hour.

## Alternatives

- **Only what changed since the last sync, by `updatedAt`.** It costs fewer requests, but it never finds many of the links and dependencies.

## Consequences

- A change that a webhook missed can take over one hour to appear.
- The time of an inferred status is when it was read, not when it changed. Changes between two reads are lost.
- The requests of a sync grow with the history of the repositories.
