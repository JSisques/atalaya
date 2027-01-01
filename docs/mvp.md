# MVP definition

Approved by the owner on 2026-12-23.

## Problem and goal

Issues live in separate repositories, so knowing how each project is going means opening them one by one, and GitHub Projects does not convince the owner. Atalaya joins the repositories the owner activates and lets him, or an AI, see and manage the work in one place.

One user, and only repositories under his personal account.

## What it does

| Area            | Behavior                                                                                                                                                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repositories    | The GitHub App sees all of them; only the ones the owner activates are imported. New ones appear as pending. Deactivating one takes it out of the board and the metrics, and keeps what is stored. A project is a repository |
| Board           | Backlog, In progress, In review and Done, over every active repository. Moving a card writes the status to GitHub                                                                                                            |
| Backlog column  | Issues in Draft, Backlog or Todo, and issues without a status                                                                                                                                                                |
| Done column     | Issues closed as completed in the last 14 days. Not planned and Duplicate are behind a filter                                                                                                                                |
| Pull requests   | Hang from each issue they close. One without an issue is its own card in In review, except the release pull request of release-please, which stays out of the board                                                          |
| Sync            | Webhooks bring the changes, and a periodic sync adds what they missed. The web shows when the last sync was, and has a button to run it now                                                                                  |
| Filters         | By project and other fields, kept in the URL. Everything is shown by default                                                                                                                                                 |
| Versions        | Current version, next version, releases and tags of each project. The next version and its changes come from the open release-please pull request, which has the label `autorelease: pending`                                |
| Metrics         | Merged pull requests per week, commits, and lines added and deleted; in total and per project. For the last 4 or 12 weeks, the last year or a range of dates                                                                 |
| Relations       | GitHub's own sub-issues, dependencies and references, and what is blocked                                                                                                                                                    |
| Issue templates | Edited in Atalaya and stored in a public `.github` repository, which the owner creates. While it is missing, the board shows a reminder that can be put off for a week                                                       |
| MCP, read       | Statuses, issues, pull requests, versions and metrics                                                                                                                                                                        |
| MCP, write      | Create, edit, comment, move and close issues, without confirmation                                                                                                                                                           |
| MCP, limits     | It offers no delete operation. Creating an issue requires a repository; an approximate name is resolved, and an ambiguous one returns the candidates instead of guessing                                                     |
| Access          | The web signs in with the owner's GitHub account; the MCP uses its own token                                                                                                                                                 |

**How metrics count:** all the merged pull requests, also those of bots and releases. Commits of the default branch, without merges or bots. Lines include lockfiles and generated code, because GitHub reports them per commit.

**Automations:** none to build. GitHub already moves an issue when its pull request is opened, closed or merged ([ADR-0001](decisions/0001-github-native-issue-statuses.md)).

## Out of the MVP

Deployments, organizations and third-party repositories, more users, saved views, configurable workflows, and rules between repositories.

## Phases

Each phase is a [milestone](https://github.com/JSisques/atalaya/milestones), and each issue says what blocks it.

| Phase                      | Result                                                         | Needs first                                                                                                        |
| -------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 0. Spike                   | An App can set statuses, and the webhooks carry what we need   | The owner registers the App                                                                                        |
| 1. Data                    | Import, webhooks, periodic sync and rebuildable projections    | nestjs-kit 0.2.0 published, and a PostgreSQL event store ([#43](https://github.com/JSisques/nestjs-kit/issues/43)) |
| 2. Read-only board         | Sign-in, board and filters                                     | nestjs-kit `/auth` ([#8](https://github.com/JSisques/nestjs-kit/issues/8)), react-kit 0.1.0                        |
| 3. Writing                 | Move, create, edit, comment and close issues                   | -                                                                                                                  |
| 4. MCP                     | Read, then write                                               | nestjs-kit `/mcp` published                                                                                        |
| 5. Versions and metrics    | Releases, pull requests, commits and lines                     | -                                                                                                                  |
| 6. Relations and templates | Blocked work across repositories, and the `.github` repository | -                                                                                                                  |

Phase 1 starts from [scaffold](https://github.com/JSisques/scaffold), once it uses the current ddd-kit and nestjs-kit ([#46](https://github.com/JSisques/scaffold/issues/46)).

## GitHub limits that shape the design

- Failed webhooks are not retried. They can be redelivered for [3 days](https://docs.github.com/en/webhooks/using-webhooks/handling-failed-webhook-deliveries), and [order is not guaranteed](https://docs.github.com/en/webhooks/testing-and-troubleshooting-webhooks/troubleshooting-webhooks).
- The [Events API](https://docs.github.com/en/rest/activity/events) keeps 300 events and 30 days, so history is imported from issues, timelines, pull requests and commits.
- An App installation gets [5,000 REST requests per hour](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) or more.
- Closing keywords only work in pull requests that target the [default branch](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue).
- Issue dependencies work between repositories through the REST API: checked on 2026-12-23 with the issues of this project.
- One valid template in a repository disables [all the default ones](https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/creating-a-default-community-health-file). Nine repositories have their own today.

## Open questions

- When the App gets permission to write contents. Saving the issue templates needs it, and it applies to every repository of the installation, so it stays read-only until phase 6.
- Whether a link made by hand between a pull request and an issue reaches us by webhook. If not, the periodic sync picks it up.
