# ADR-0001: The status of an issue is GitHub's native status

- **Status:** Accepted
- **Date:** 2026-12-23

## Decision

Atalaya reads and writes GitHub's [issue statuses](https://docs.github.com/en/issues/tracking-your-work-with-issues/learning-about-issues/about-issue-statuses). It creates no `status:*` labels.

Only the GitHub adapter knows about them: the domain has its own four columns. Statuses are read by `id`, never by `name`, which [can change](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/issue-status-webhooks-and-workflows). The REST API writes them by name.

## Context

The first specification used labels. GitHub has since added statuses, in public preview, and `GET /repos/JSisques/nestjs-kit/planning-statuses` confirms this account has them. GitHub also makes the moves the specification asked us to automate.

## Alternatives

**`status:*` labels.** A stable API, but they have to be created in every repository, the automations have to be written, and they would live next to the native status and contradict it.

## Consequences

- No labels to create and no label automations to maintain.
- The preview can change. The adapter keeps that change in one place.
- A pull request in a private repository does not move issues of another repository.
