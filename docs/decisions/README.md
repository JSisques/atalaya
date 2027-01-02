# Decisions

| ADR                                                                                | Decision                                                                   |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| [0001](0001-github-native-issue-statuses.md)                                       | The status of an issue is GitHub's native status                           |
| [0002](0002-events-are-observed-facts.md)                                          | Events are facts observed in GitHub, not the source of truth               |
| [0003](0003-generic-pieces-go-to-the-kits.md)                                      | Generic pieces are built in the kits                                       |
| [0004](0004-people-and-ais-write-with-different-identities.md)                     | The owner and the AIs write with different identities                      |
| [0005](0005-stack-from-scaffold.md)                                                | The stack is the one of scaffold, with REST, MCP and a worker              |
| [0006](0006-deployed-on-the-homelab.md)                                            | Atalaya runs on the homelab, on Kubernetes, and only its webhook is public |
| [0007](0007-the-worker-owns-the-event-log.md)                                      | The worker owns the event log, and finds by itself what to import          |
| [0008](0008-the-sync-reads-the-whole-history-again.md)                             | The sync reads the whole history again every hour                          |
| [0009](0009-the-projections-are-built-from-whole-timelines.md)                     | The projections are built from whole timelines                             |
| [0010](0010-sign-in-with-the-github-app.md)                                        | The owner signs in with the GitHub App                                     |
| [0011](0011-the-user-token-is-stored-encrypted.md)                                 | The user token is stored encrypted                                         |
| [0012](0012-the-board-shows-a-move-before-the-worker-reads-it.md)                  | The board shows a move before the worker reads it                          |
| [0013](0013-the-board-shows-new-issues-and-titles-before-the-worker-reads-them.md) | The board shows new issues and titles before the worker reads them         |
