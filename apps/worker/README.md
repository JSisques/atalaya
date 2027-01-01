# @repo/worker

A [NestJS](https://nestjs.com/) app that runs tasks outside a request: on a
schedule, or when something puts a job in its queues. It has a DDD/CQRS base, the one of [`@repo/api`](../api/README.md), with PostgreSQL for the data and the
[jobs module of nestjs-kit](https://github.com/JSisques/nestjs-kit#jobs), over
[BullMQ](https://docs.bullmq.io/) on Redis, for the queues. The app only
configures the module, in `src/core/core.module.ts`.

```text
Schedule -> BullMQ queue -> job -> command -> PostgreSQL
```

## Quick start

From the repository root:

```sh
pnpm install
docker compose -f apps/api/docker-compose.yml up -d --wait     # PostgreSQL
docker compose -f apps/worker/docker-compose.yml up -d --wait  # the services of the worker
cp apps/worker/.env.example apps/worker/.env
pnpm --filter @repo/worker db:migrate
pnpm --filter @repo/worker start
```

`pnpm dev` starts it in watch mode, together with the other apps.

## Environment variables

The app fails at startup when one is missing or invalid. The error never shows a
URL.

| Variable                      | Required | Meaning                                                                         |
| ----------------------------- | -------- | ------------------------------------------------------------------------------- |
| `DATABASE_URL`                | yes      | `postgres://` or `postgresql://` URL                                            |
| `GITHUB_API_URL`              | no       | URL of the API of GitHub. Only the tests set it                                 |
| `GITHUB_APP_ID`               | yes      | Id of the [GitHub App](../api/README.md#github-app), the same one as in the API |
| `GITHUB_APP_PRIVATE_KEY`      | yes      | Its private key, in PEM and then in base64, in one line                         |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | no       | Turns on the [traces](#traces) and says where they go                           |
| `REDIS_URL`                   | yes      | `redis://` or `rediss://` URL                                                   |
| `WORKER_PORT`                 | no       | Port of the health checks, `3001` by default                                    |

`dev`, `start` and `db:*` also read them from `apps/worker/.env`, if it exists. A
variable that is already in the environment wins. Git ignores that file, and the
image does not have it.

It does not read `PORT`, because with `pnpm dev` the api would get the same one.

Redis must have `maxmemory-policy noeviction`, as in the compose files: with
another policy it deletes jobs when it has no memory left.

## Commands

```sh
pnpm --filter @repo/worker dev          # start the app in watch mode
pnpm --filter @repo/worker build        # compile to dist/
pnpm --filter @repo/worker start        # run the built app
pnpm --filter @repo/worker lint         # ESLint (zero warnings allowed)
pnpm --filter @repo/worker check-types  # TypeScript type-check
pnpm --filter @repo/worker test         # unit tests, no services
pnpm --filter @repo/worker test:e2e     # the real app against PostgreSQL and Redis
```

`test:e2e` needs the migrations applied. Without variables it uses the compose
services. It always uses the Redis database 15, so that it does not take the jobs of
`pnpm dev`.

## Import of the history

When a repository is activated, the worker stores what already happened in it as
events, so the metrics do not start at zero. Nothing has to be asked: a job looks
every minute for active repositories whose import is not finished, or finished
over an hour ago, for the [sync](#sync).

| From                          | Events                                                                                                                                                   |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Issues and their timeline     | Opened, closed and why, reopened, renamed, labels, assignees, milestones, parent issue, what blocks it, references, and the pull requests linked by hand |
| Status of each issue          | The current one, [inferred](#sync)                                                                                                                       |
| Pull requests                 | Opened, merged with its lines, closed, reopened, renamed, draft or ready, labels, assignees, milestones, references and links                            |
| Commits of the default branch | Each one with its author, its lines and how many parents it has                                                                                          |
| Releases and tags             | Each published release and each tag                                                                                                                      |

- **Each fact is stored once.** Each issue, pull request, commit, release and tag
  has a timeline in `stored_events`, and a fact has a key inside it, such as
  `merged`. Reading the history again
  gives the same key ([ADR-0007](../../docs/decisions/0007-the-worker-owns-the-event-log.md)).
- **It can be cut at any moment.** It reads one page at a time, and stores its
  facts and where it was, in `repository_import`, in one transaction.
- **When GitHub limits the requests, it waits** until the time that GitHub says,
  and sends none meanwhile. After any other failure of GitHub it logs it, and tries
  that repository again 10 minutes later.
- **Deactivating a repository stops its import**, and activating it again continues
  it.

### Sync

A webhook can be lost, for example while Atalaya is stopped. So one hour after an
import finished, it starts again.

- **It reads the whole history again**, not only what changed. GitHub does not
  always change the `updatedAt` of an issue for links made by hand, dependencies
  and references ([ADR-0008](../../docs/decisions/0008-the-sync-reads-the-whole-history-again.md)).
  The facts that are already stored are not repeated.
- **It also reads the current status of each issue.** When it is not the last known
  one, it stores a change of status marked as inferred (`inferred: true`). Its
  date is when it was read, not when it changed, and it has no author.
- **Repositories whose import is not finished go first**, then the one that
  finished longest ago.

### What GitHub does not let us recover

- **The changes of status of an issue** (`Backlog`, `In progress`...). GitHub gives
  the current one, but not when it changed or who did it. The [sync](#sync) infers
  a change from it, and misses the ones between two reads.
- **What was deleted:** issues, releases, tags and comments.
- **The commits that a force push removed** from the default branch.
- **Who created a tag that is not annotated, and when.** The date is the one of its
  commit.
- **The old names of a label:** an event has its current name.
- **The old base and head branches of a pull request:** the event of its opening has
  the last ones.
- **A parent, a blocker or an assignee that no longer exists.** That event is left
  out.

The comments, the reviews and the texts of the issues can be read, but nothing uses
them yet, so they are not imported.

## Projections

The dashboard reads tables built from the events. A job brings them up to date
every minute, so a new fact can take that long to show.

| Table                 | One row for each                                 |
| --------------------- | ------------------------------------------------ |
| `issue`               | Issue                                            |
| `pull_request`        | Pull request                                     |
| `commit`              | Commit                                           |
| `release`             | Release                                          |
| `tag`                 | Tag                                              |
| `timeline_projection` | Nothing: its only row says how far the log is in |

A change builds the row again from all the facts of its timeline, sorted by when
they happened, so the order in which they were stored does not matter
([ADR-0009](../../docs/decisions/0009-the-projections-are-built-from-whole-timelines.md)).

To build everything again, run:

```sql
delete from timeline_projection;
```

The next run, within a minute, empties the tables and builds them from the whole
log in one transaction, so the web keeps reading the old rows meanwhile. Do it
after a change to how a row is built, or a new column, once the new version is
running.

The api reads these tables with virtual entities, and leaves out the inactive
repositories itself: a deactivated repository keeps its rows.

## How a job runs

- **One queue for each kind of job.** Each replica runs one job of a queue at a
  time, or what `concurrency` says.
- **A scheduled run is enqueued once**, with any number of replicas. A run that
  takes longer than its interval does not overlap with the next one: the next one
  waits, and the ones that were due in the meantime are skipped.
- **A job may run more than once:** when it fails, or when its replica stops in
  the middle. Every run gets the same `id`, a UUID, so use it as the id of the row
  you write. An assert service of the command rejects an id that exists, and the job
  takes that exception as done.
- **The ids of the scheduled runs changed** with the move to the jobs module of
  nestjs-kit. A scheduled run that was stored before the update and is delivered
  again after it gets another `id`, so it writes a second row. A job whose own id
  is a UUID keeps the same `id`.
- **A job that fails is retried** up to 3 times in total, waiting 1 second and
  then 2. After that it stays in the failed jobs of its queue. Redis keeps the last
  100 finished jobs and 1000 failed ones of each queue.
- **On SIGTERM** the app takes no more jobs and waits for the running ones.
  The deployments give it one minute; if your jobs are longer, raise
  `stop_grace_period` in `infra/compose` or `terminationGracePeriodSeconds` in `infra/kubernetes`. A job that is cut runs again in another replica, and the
  log has "Job stalled". If it is cut a second time, it goes to the failed jobs.

A task that keeps the CPU busy for more than 30 seconds without an `await` does not
renew its lock, and another replica starts it again: split it.

Each run logs `Job completed` or `Job failed` with the queue, the id of the job,
the attempt and the duration. Its `id` is the `correlationId` of everything that it
logs. A failed run also logs its `error`, an object with the `type`, the `message` and
the `stack`. A connection that fails logs `Redis error`, once for each outage.

## Health

`GET /health/live` answers 200 while the process runs. `GET /health/ready` answers
503 when one of these is unhealthy. The port is only for that: do not publish it.

- `database`: PostgreSQL does not answer.
- `jobs`: Redis does not answer.
- `schedules`: a schedule with `maxSilenceMs` has not finished well for longer
  than that, or Redis does not answer.

`maxSilenceMs` is an option of the `schedule` of `@QueueJob`:

```ts
@QueueJob({
  queue: "report-build",
  schedule: { pattern: "* * * * *", maxSilenceMs: 5 * 60 * 1_000 },
})
```

Make it longer than the interval plus what a run takes. The date of the last good
run is in Redis, so a restart does not lose it: after a stop longer than
`maxSilenceMs`, the worker is not ready until the next run.

A task that fails then takes the instance out of service and can stop a
deployment: leave the option out of a schedule for which that is worse than the
silence.

## Traces

They are off without `OTEL_EXPORTER_OTLP_ENDPOINT`, and work like [the ones of the api](../api/README.md#traces), with the same variables. They have no data
of the jobs or values of the queries. Each run of a job has a span with the name of
its queue. The run continues the trace of the request that enqueued it, also when it
is retried, and a scheduled one starts its own.

Whatever enqueues a job sends its trace in the `telemetry.metadata` option of the
job, which is where BullMQ keeps it: an object with `traceparent`, as JSON.

[Jaeger](../api/README.md#see-them-in-local) shows them in local, in the service `worker`.

The health checks and the requests that a job makes over HTTP are not traced: for
the second ones, add their instrumentation in `src/core/tracing/start-tracing.ts`.

The variable is the base URL of any destination that takes OTLP over HTTP, and the
app adds `/v1/traces`. If it needs a credential, set `OTEL_EXPORTER_OTLP_HEADERS`.
To see the traces in local, run [Jaeger](https://www.jaegertracing.io) and set the
variable to its port 4318: they are in the service `worker`. On SIGTERM the app
sends the last ones before it exits.

## Add a context or a worker

One worker can hold many contexts, so a new kind of task is usually a new context
of this one: follow [Add a scheduled task](#add-a-scheduled-task). Add another
worker for a task that:

- scales apart,
- needs heavy dependencies of its own, such as a browser, or
- must not affect the others when it fails.

```sh
pnpm gen:worker                             # asks for what it needs
pnpm gen:worker --name example              # apps/example-worker, without questions
```

It copies the base of this app, without its contexts.
The new worker uses the same PostgreSQL and Redis, and has its own:

- name, `example-worker`: the prefix of its queues, the service of its traces, the
  table of its migrations and its snapshot
- port of the health checks, the next one that is free, and its variable,
  `EXAMPLE_WORKER_PORT`
- services in `infra/compose`, and image in each release

CI runs its checks and its tests with no change, because its steps select every
package that ends in `worker`.
What a new worker does not have is [Kubernetes](../../infra/kubernetes/README.md#add-another-worker).

A change in the base of this app does not reach the workers that exist: make it in
each one.

## Add a scheduled task

1. Write the command in `src/contexts/<name>/`, in its [layers](#structure), as in the api: see [Add a context](../api/README.md#add-a-context).
2. Write `transport/cron/jobs/<task>/<task>.job.ts`:

   ```ts
   @QueueJob({ queue: "report-build", schedule: { pattern: "0 * * * *" } })
   @Injectable()
   export class ReportBuildJob implements IJobHandler {
     constructor(@Inject(COMMAND_BUS) private readonly commands: ICommandBus) {}

     async run({ id }: IJobRun): Promise<void> {
       await this.commands.dispatch(new ReportBuildCommand({ id }));
     }
   }
   ```

   The pattern is a cron one, with an optional first field for the seconds, in
   the time zone of the process or in `tz`. The job holds no logic: it only
   dispatches a command. `QueueJob` comes from `@jsisques/nestjs-kit/jobs`, and
   `IJobHandler` and `IJobRun` from `@jsisques/ddd-kit/application`. To watch that
   it keeps running, add [`maxSilenceMs`](#health).

3. Add it to `CRON_PROVIDERS` in the module of the context, and the module to
   `CONTEXT_MODULES`, in `src/contexts/contexts.module.ts`.

Redis stores the schedules. When you delete or rename a task, delete the one of its
old queue too, or it leaves a job that nobody takes:

```sh
docker compose -f apps/worker/docker-compose.yml exec redis \
  sh -c 'redis-cli --scan --pattern "worker:report-build:*" | xargs redis-cli del'
docker compose -f apps/worker/docker-compose.yml exec redis \
  redis-cli hdel worker:schedules report-build:since report-build:finished
```

PostgreSQL cancels a statement that runs for over 30 seconds. If a task needs more,
change the limits in `src/core/database/database.module.ts`.

## Add a job that something else enqueues

It is the same class, without `schedule`, in
`transport/bullmq/consumers/<task>/<task>.consumer.ts`.

1. Declare the prefix, the queue, the name and the schema of the data, in `data`,
   where whoever enqueues it can import them. The prefix is the name of the worker.
2. The data comes from outside the app: give the schema to `@QueueJob`, as
   `schema`, and `run` gets its output. Data that does not match fails the job
   without retries, and the failed job names the fields.

Whoever enqueues it publishes the contract with `JOB_PUBLISHER`, or uses a BullMQ `Queue` with that name and
prefix, and chooses `attempts` and `backoff` there. If the id of the job is a
UUID, the run gets that same `id`.

## Read data of the api

Both apps use the same database, and each one owns its tables: the worker never
writes the ones of the api. To read one, declare a virtual entity in the
`infrastructure` of your context, with only the columns that you need, and use it in
a read repository of your own:

```ts
export const InvoiceEntity = defineEntity({
  name: "InvoiceEntity",
  expression: "select id, title from invoice",
  properties: { id: p.uuid(), title: p.string() },
});
```

It has no table for MikroORM: it cannot be written, and it stays out of the
migrations. Register it with `MikroOrmModule.forFeature`, like any other. If the api
changes one of those columns, change it here too.

## Migrations

The commands are `db:migrate`, `db:migration:create` and `db:migration:check`, as in the api, and so are [its rules](../api/README.md#migrations). The applied ones are
in the table `worker_migrations`, so the migrations of both apps can run in any order.

- `db:migrate` applies the pending migrations: the app never changes the schema at
  startup. `db:migration:create` writes one with the changes of the entities, and
  `db:migration:check` fails if a change has none.
- Commit the migrations and their snapshot, in `src/core/database/migrations/`.
  Keep the generated file name, and never edit one that was already applied.
- The build does not clean `dist/`: delete it after removing or renaming a
  migration or an entity.

## Structure

```text
src/
  main.ts, app.module.ts
  core/         config, clock, database, tracing and the name of the worker
    core.module.ts      the technical setup of the app
  contexts/
    contexts.module.ts  the list of the contexts
    history/            the event log, its projections and the imports
test/           end-to-end specs
```

The layers and file names are enforced by lint: `domain` depends on nothing,
`application` on `domain`, and `infrastructure` and `transport` on both, never on
each other. Transports only use the bus ports. Inside `src/`, only `./` is relative:
other folders are imported with `@/`. Every module declares its groups as constants,
and `@Module` only spreads them.

## Container image

`Dockerfile` builds one image, which also applies the migrations, with the command
`node dist/migrate.js`, like [the one of the api](../api/README.md#container-image).
The build context is the repository root:

```sh
docker build -f apps/worker/Dockerfile -t atalaya-worker .
```
