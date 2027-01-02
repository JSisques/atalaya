# ADR-0012: The board shows a move before the worker reads it

- **Status:** Accepted
- **Date:** 2027-01-02

## Decision

- After GitHub accepts a move, the API keeps it in its own table, `issue_move`, with what the row of the worker said at that moment.
- The board shows the move while the row of the worker still says that, and for 2 hours at most. Else it shows the row.

## Context

- The worker owns the `issue` table ([ADR-0007](0007-the-worker-owns-the-event-log.md)), and the API must not write it.
- The worker reads GitHub again only every hour ([ADR-0008](0008-the-sync-reads-the-whole-history-again.md)), so a card would go back after a move.

## Alternatives

- **Write the `issue` table from the API.** Two writers for one projection, and the next build of the worker replaces the row.
- **Read the issue from GitHub at each request of the board.** The board would depend on GitHub, with one call for each card.
- **Keep the move only in the web app.** It is lost when the page is loaded again.

## Consequences

- An issue that goes back in GitHub to what it was, before the worker reads it, shows the move until the 2 hours end.
- A change that the worker reads replaces the move at once.
- The table keeps one row for each issue that was moved.
