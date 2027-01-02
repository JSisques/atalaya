# ADR-0013: The board shows new issues and titles before the worker reads them

- **Status:** Accepted
- **Date:** 2027-01-02

## Decision

- After GitHub creates an issue, the API keeps it in its own table, `issue_creation`, with the id that the worker will give to it. The board shows it while `issue` has no row with that id, and for 2 hours at most.
- After GitHub takes a new title, the API keeps it in `issue_rename`, with the title that the row of the issue had. It wins while the row still has that one, and for 2 hours at most.
- Descriptions and comments are not stored: they are read from GitHub when a card is opened.

## Context

- The worker owns the `issue` table ([ADR-0007](0007-the-worker-owns-the-event-log.md)), reads GitHub again only every hour ([ADR-0008](0008-the-sync-reads-the-whole-history-again.md)), and the API must not write it.
- A move is already shown in the same way ([ADR-0012](0012-the-board-shows-a-move-before-the-worker-reads-it.md)).

## Alternatives

- **Write the `issue` table from the API.** Two writers for one projection, and the next build of the worker replaces the row.
- **Show nothing until the worker reads it.** A new issue would be missing from the board for up to an hour, and would be created again.
- **Store descriptions and comments.** A second copy that goes out of date, for what is only read when a card is opened.

## Consequences

- A created issue that the worker does not read in 2 hours leaves the board until it does.
- A title that goes back in GitHub to what it was, before the worker reads it, shows the new one until the 2 hours end.
- Opening a card depends on GitHub.
- The tables keep one row for each issue that was created or renamed.
