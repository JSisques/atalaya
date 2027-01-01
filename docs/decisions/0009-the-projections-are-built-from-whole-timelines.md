# ADR-0009: The projections are built from whole timelines

- **Status:** Accepted
- **Date:** 2027-01-02

## Decision

- The projections of [ADR-0002](0002-events-are-observed-facts.md) have one row for each timeline: issues, pull requests, commits, releases and tags.
- A new fact does not change the row. The row is built again from all the facts of the timeline, sorted by the date when they happened.
- A job of the worker does it every minute, with one checkpoint in the log for all the tables. Without the checkpoint, it empties the tables and builds them from the whole log.

## Context

- The events are stored in the order we learn them, not in the order they happened.
- The dashboard needs the same rows after a projection is built again.

## Alternatives

- **Apply each event to the row.** The result depends on the order, so every column would need the date of its last change.
- **Project in the transaction that appends the event.** Every writer has to remember it, and building the projections again needs a second path.

## Consequences

- A change shows up to one minute late.
- [#6](https://github.com/JSisques/atalaya/issues/6) can send the command as soon as it stores a fact.
- Building everything again loads the whole log in memory.
- Facts of the same second are ordered by their key.
