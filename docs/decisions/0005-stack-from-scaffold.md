# ADR-0005: The stack is the one of scaffold, with REST, MCP and a worker

- **Status:** Accepted
- **Date:** 2027-01-01

## Decision

Atalaya starts from [scaffold](https://github.com/JSisques/scaffold) at `e870d7f`, with this setup:

```sh
pnpm run setup --name atalaya --apps api,worker,web \
  --transports rest,mcp --web-client rest --kubernetes
```

| Piece                    | Choice                                                                         |
| ------------------------ | ------------------------------------------------------------------------------ |
| API                      | NestJS with ddd-kit and nestjs-kit, PostgreSQL and MikroORM                    |
| Web                      | React with react-kit and ui-kit, calling the API over REST                     |
| AIs                      | The MCP transport of the API                                                   |
| Import and periodic sync | A worker, with BullMQ on Redis                                                 |
| Deployment files         | Docker Compose and Kubernetes, see [ADR-0006](0006-deployed-on-the-homelab.md) |

## Context

The sign-in and the GitHub webhooks need REST in any case. Importing a repository is long work that GitHub rate limits can interrupt.

## Alternatives

- **tRPC or GraphQL for the web.** A second way to call the API, for a single client.
- **The sync inside the API, with `@nestjs/schedule`.** No Redis and one process less, but retries would be ours to write, and an import would share the process that answers the web.

## Consequences

- Redis and the worker are two more things to deploy.
- The setup removed the notes example, and with it the code with which the API asks the worker for a job. The import does not need it ([ADR-0007](0007-the-worker-owns-the-event-log.md)).
- The integration events over Redis are out: no other service listens to them.
