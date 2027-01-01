# @repo/api

A [NestJS](https://nestjs.com/) API app for the `atalaya` monorepo: a DDD/CQRS
base on [`@jsisques/ddd-kit`](https://github.com/JSisques/ddd-kit) and
[`@jsisques/nestjs-kit`](https://github.com/JSisques/nestjs-kit), with
PostgreSQL and [MikroORM](https://mikro-orm.io/), served over the [transports](#endpoints) below, and linted by
[`@jsisques/eslint-config`](https://github.com/JSisques/eslint-config).
Users sign in at an external OpenID Connect provider: see
[Authentication](#authentication).

`ddd-kit` defines the framework-free contracts. `nestjs-kit` connects them to
NestJS: request context, JSON logs, buses, problem details, health checks,
persistence and the transports. The app only configures those
modules, in `src/core/core.module.ts`.

## Quick start

From the repository root:

```sh
pnpm install
docker compose -f apps/api/docker-compose.yml up -d --wait     # PostgreSQL and the provider
cp apps/api/.env.example apps/api/.env
pnpm --filter @repo/api db:migrate
pnpm --filter @repo/api build
pnpm --filter @repo/api start
```

## Environment variables

The app reads them from the process environment and fails at startup when one is
missing or invalid. `dev`, `start` and `db:*` also read them from
`apps/api/.env`, if it exists. A variable that is already in the environment
wins. Git ignores that file, and the image does not have it.

| Variable                      | Required | Meaning                                                                                                  |
| ----------------------------- | -------- | -------------------------------------------------------------------------------------------------------- |
| `AUTH_AUDIENCE`               | yes      | The `aud` that the [access tokens](#authentication) of this api have                                     |
| `AUTH_CLIENT_ID`              | yes      | Client of the web app in the provider, for the [session](#session-endpoints)                             |
| `AUTH_CLIENT_SECRET`          | yes      | Secret of that client                                                                                    |
| `AUTH_ISSUER`                 | yes      | URL of the provider, exactly as in the `iss` of its tokens. `https://`, or `http://` for a loopback host |
| `AUTH_PERMISSIONS_CLAIM`      | no       | Claim with the [permissions](#permissions), `scope` by default                                           |
| `AUTH_REDIRECT_URI`           | yes      | The `/auth/callback` of the web app. Its origin is the only one that can use the session                 |
| `AUTH_SCOPE`                  | no       | Scopes of the sign in, with `openid`. `openid offline_access` by default                                 |
| `AUTH_TENANT_CLAIM`           | no       | Claim with the tenant of the user, `tenant_id` by default                                                |
| `DATABASE_URL`                | yes      | `postgres://` or `postgresql://` URL                                                                     |
| `GITHUB_API_URL`              | no       | URL of the API of GitHub, `https://api.github.com` by default. Only the tests set it                     |
| `GITHUB_APP_ID`               | yes      | Id of the [GitHub App](#github-app)                                                                      |
| `GITHUB_APP_PRIVATE_KEY`      | yes      | Private key of the [GitHub App](#github-app), in PEM and then in base64, in one line                     |
| `METRICS_TOKEN`               | no       | Turns on the [metrics](#metrics); reading them needs it                                                  |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | no       | Turns on the [traces](#traces) and says where they go                                                    |
| `PORT`                        | no       | Listening port, `3000` by default                                                                        |
| `RATE_LIMIT`                  | no       | [Requests per minute](#rate-limit) that each client can send, `100` by default                           |
| `TRUST_PROXY`                 | no       | [Proxies](#behind-a-proxy) that say the address of the client, none by default                           |

The migrations need only `DATABASE_URL`. The provider does not have to be running
when the app starts.

Docker Compose starts a local PostgreSQL with throwaway credentials and a local
[provider](#local-provider). All are reachable only
from this machine. To deploy the app,
see [`infra/`](../../infra/README.md).

PostgreSQL cancels any statement of the app that runs for over 30 seconds.
Migrations have no limit.

## Commands

```sh
pnpm --filter @repo/api dev          # start the app in watch mode
pnpm --filter @repo/api build        # compile to dist/
pnpm --filter @repo/api start        # run the built app
pnpm --filter @repo/api lint         # ESLint (zero warnings allowed)
pnpm --filter @repo/api check-types  # TypeScript type-check
pnpm --filter @repo/api test         # unit tests, no database
pnpm --filter @repo/api test:e2e     # the real app against its services
```

`test:e2e` builds the app first and needs the migrations applied. It uses the compose services when
the variables of the services are unset, and leaves the rows it creates there.

It needs no identity provider: `test/fake-provider.ts` starts one and signs the tokens.
Nor GitHub: `test/fake-github.ts` starts one, with a key made for the run.

## GitHub App

The API reads GitHub as a [GitHub App](https://docs.github.com/en/apps), through
its REST API. What it can see comes from the permissions of the App, which are
set in GitHub, and from the repositories of its installation. The App is private,
so it has one installation at most.

Download a private key of the App and write it in base64, in one line:

```sh
base64 < /path/to/the/key | tr -d '\n'
```

The app checks at startup that it is a RSA private key. It does not call GitHub
until it needs to.

To start it in local without the real App, set any `GITHUB_APP_ID`, such as `1`,
and a throwaway key:

```sh
export GITHUB_APP_ID=1
export GITHUB_APP_PRIVATE_KEY=$(openssl genrsa 2048 | base64 | tr -d '\n')
```

Everything works but the repositories, which answer `GITHUB_APP_NOT_CONNECTED`.

## OpenAPI document

`openapi.json` describes the REST endpoints, with their filters, pages and errors. After you change one, write it again from the root, with no database,
and commit what changes:

```sh
pnpm run openapi
```

It also writes the types of the [web app](../web/README.md).

CI fails when what it writes is out of date. Do not edit it by hand: it comes from
the code.

- **Body:** the Zod schema of `@Body({ schema })`, with nothing to add.
- **Answer:** the class of the response, with `@ApiProperty` in each field. Name
  it in the controller with `@ApiOkResponse`.
- **List:** `@ListCriteria` reads the filters, the sort and the page, and
  describes them. Use it instead of `@QueryCriteria`.
- **Errors:** `@ApiProblems(400, 413, 415)`, which are the ones of any `POST`,
  with the ones of its use case. All the endpoints have 429 and 500.

`test/openapi.e2e-spec.ts` checks that the real answers match the document. Add
the ones of each new endpoint. The API does not serve the document.

## Migrations

The app never changes the schema at startup. These commands build first and need
`DATABASE_URL`:

```sh
pnpm --filter @repo/api db:migrate           # apply pending migrations
pnpm --filter @repo/api db:migration:create  # diff the entities into a migration
pnpm --filter @repo/api db:migration:check   # fail if an entity change has no migration
```

Migrations and their schema snapshot live in `src/core/database/migrations/`;
commit both. CI runs `db:migration:check`, which compares the entities with the
snapshot and needs no running database. Keep the generated file name: a `--name` suffix breaks the lint
naming rule. The build does not clean `dist/`, so delete it after removing or
renaming a migration or an entity.

## Example data

A new database is empty. With the migrations applied, this command builds and adds
the example data of the contexts, and needs the variables of the app:

```sh
pnpm --filter @repo/api db:seed
```

It is only for a local database: it refuses to run when `NODE_ENV` is
`production` or when the host of `DATABASE_URL` is not this machine. The build
leaves it out, so it is not in the image either.

Each context has its own seed next to its module, `<name>.seed.ts`, and the
command finds it by that suffix. It exports a `seed` function of the type `Seed`
(`src/core/seed/seed.type.ts`). Build the aggregates with their builder and save
them with the write repository, so that the rules of the
domain apply. Give them fixed ids, and skip the ones that exist.

## Container image

`Dockerfile` builds one image, which runs as a non-root user. The build context
is the repository root:

```sh
docker build -f apps/api/Dockerfile -t atalaya-api .
```

It holds the compiled app and its production dependencies. With the command
`node dist/migrate.js`, instead of its own, it applies the pending migrations and
exits. Run it before you start a new version: if it fails, the earlier one is still
running.

## Endpoints

HTTP errors are [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)
`application/problem+json`. Every response carries `x-correlation-id`: the
client's one when it sends a valid one, else a new one.

`GET /health/live` answers 200 while the process runs; `GET /health/ready`
answers 503 when the database does not.

Both are public. Every
other endpoint of any transport needs an [access token](#authentication).

### Rate limit

Each client can send 100 requests per minute, or what `RATE_LIMIT` says. It has
one count for every transport together. Over the limit, every
HTTP transport answers 429 with problem details, and `Retry-After` has the
seconds to wait. The minute starts with the first request of the client.

`/health` has no limit.

A client is an IP address, so the people who share one, as in an office, also
share its limit.

#### Behind a proxy

By default the app trusts no proxy, so it ignores `X-Forwarded-For`: otherwise a
client could make one up in each request and avoid the limit. But behind a proxy
every client then has the address of the proxy, and **all of them share one
limit**. If you have one, set `TRUST_PROXY` to its address, or to several,
separated by commas:

```sh
TRUST_PROXY=10.0.0.5,10.1.0.0/16
```

A network, such as `10.1.0.0/16`, trusts everything in it: anyone who calls the
app from there can make up an address.

#### With several replicas

The counts live in the memory of each replica. With
three replicas, a client can send up to three times the limit.

### Stop

On SIGTERM the api goes on answering while clients keep HTTP connections open, for
5 seconds at most, and each answer has `Connection: close`: the client opens the next
connection to another replica. Without it, a request sent on a connection that is
being closed is lost. `GET /health/ready` answers 503 meanwhile. After the 5 seconds it
logs a warning with the number of connections that clients still keep, and closes them.

Then it gives the requests in progress 10 seconds
to finish. All of it
can take more than the 10 seconds that Docker gives by default, so what is in
[`infra/`](../../infra/README.md) gives it 30.

### Security headers and CORS

Every response has the default headers of [helmet](https://helmetjs.github.io/),
set in `src/core/http/configure-app.ts`.

Over https, `Strict-Transport-Security` makes browsers use only https for a year,
on the domain **and its subdomains**. If one of them still needs http, pass
`{ strictTransportSecurity: { includeSubDomains: false } }` to `helmet`.

CORS is closed, so a page of another domain cannot read the answers. The web app does not need it: it calls the api through `/api`, on its own domain. To let
another domain in, list its exact origin, never `*`, at the end of
`configureApp`, for every transport:

```ts
app.enableCors({ origin: ["https://app.example"] });
```

MCP checks the origin on its own, so list it also in `core.module.ts`:

```ts
McpModule.forRoot({
  // ...
  allowedOrigins: ["https://app.example"],
}),
```

### REST

Every controller is under `/v1`, with nothing to declare. Only REST has a version
in its path: every other path, such as `/health` and `/metrics`, keeps its own.

A library module that brings its own controllers needs `versionNeutral` where it is
imported, as MCP has in `core.module.ts`.

To break the contract of one endpoint, add its `v2` next to it, with its own DTOs:

```ts
import { Version } from "@nestjs/common";

@Get()
find() {} // GET /v1/orders, as before

@Version("2")
@Get()
findV2() {} // GET /v2/orders
```

The other endpoints stay in `/v1`, and each client changes the path of that one
when it is ready. Delete the old method when nobody calls it.

### Repositories

The repositories that the installation of the [GitHub App](#github-app) sees are
read from GitHub at each request. Only the ones that were activated are stored.

| Endpoint                                 | Permission           | Answer                                                                         |
| ---------------------------------------- | -------------------- | ------------------------------------------------------------------------------ |
| `GET /v1/repositories`                   | `repositories.read`  | `{ items }`: all of them, newest push first, each with `active`. Not paginated |
| `PUT /v1/repositories/:id/activation`    | `repositories.write` | 204. 404 (`REPOSITORY_NOT_FOUND`) when the installation does not see the id    |
| `DELETE /v1/repositories/:id/activation` | `repositories.write` | 204, also when it was not active. What is stored is kept                       |

The `id` is the one of the repository in GitHub. The first two answer 503 when
the App has no installation, it is suspended or GitHub rejects its credentials
(`GITHUB_APP_NOT_CONNECTED`), and when GitHub fails or a request to it takes over
5 seconds (`GITHUB_UNAVAILABLE`).

### MCP

`POST /mcp`, stateless streamable HTTP. A request with an
`Origin` header, which browsers send, is
answered 403: to let a web page call it, see
[Security headers and CORS](#security-headers-and-cors). Point an MCP client at
`http://localhost:3000/mcp`.

Each request carries one message. A JSON-RPC batch is answered 400 and runs no
tool, even with a single message in it.

## Authentication

The app stores no users or passwords. Users sign in at an
[OpenID Connect](https://openid.net/developers/how-connect-works/) provider, and
each request carries its access token in `Authorization: Bearer <token>`. The
token has to be a JWT:

- signed with a key that the provider publishes in its `jwks_uri`,
- with `iss` equal to `AUTH_ISSUER` and `AUTH_AUDIENCE` in `aud`,
- with `sub`, which is the `userId`, and `exp`,
- with a `kid` if the provider publishes several keys.

The app finds the rest in the discovery document of the issuer.

| Answer | When                                                                              |
| ------ | --------------------------------------------------------------------------------- |
| 401    | No token, or one that is not valid                                                |
| 403    | A valid token without the permission of the operation                             |
| 503    | The provider does not answer (`PROVIDER_UNAVAILABLE`): the user may well be valid |

Over MCP, a missing permission is a failed call of the tool.

The app checks the keys of the provider every 10 minutes. If the provider does not
answer, it keeps the ones that it has, so the tokens that people already have still
work, but not in a replica that has just started. Nor does signing in or renewing. It waits 5
seconds at most. The keys have to be on https, as the issuer. With a key that it does
not know, it asks again at most every 30 seconds: a token signed with a new key
can get 401 for that long.

### Local provider

[`docker-compose.yml`](docker-compose.yml) runs
[`mock-oauth2-server`](https://github.com/navikt/mock-oauth2-server) on
`http://localhost:8090/default`, for development and the [tests in a browser](../e2e/README.md). **It lets anyone sign in as anyone.**

In its sign in page, type any user, which becomes `sub`. In the
claims field you can add others as JSON, such as `{ "tenant_id": "acme" }`. It
cannot change the ones of the compose file.

To call the API without the web app, ask it for a token:

```sh
curl -s http://localhost:8090/default/token -d grant_type=password \
  -d username=me -d password=any -d scope=openid -d client_id=me -d client_secret=any
```

It keeps its refresh tokens in memory, so restarting it signs everyone out.

### Claims

The permissions come from the claim `AUTH_PERMISSIONS_CLAIM`, as a list or as a
text separated by spaces. The tenant comes from `AUTH_TENANT_CLAIM`, a text, and
is `null` without it. A claim name is looked up as it is, so it can have dots
(`https://app.example/roles`), and else as a path (`realm_access.roles`).

| Provider           | Permissions claim                   | Tenant claim     | Also needed                                                 |
| ------------------ | ----------------------------------- | ---------------- | ----------------------------------------------------------- |
| Auth0              | `scope`, or `permissions` with RBAC | `org_id`         | `AUTH_ISSUER` ends in `/`; the API allows offline access    |
| Keycloak           | `scope`, or `realm_access.roles`    | one that you map | A mapper that adds `AUTH_AUDIENCE` to `aud`                 |
| Microsoft Entra ID | `scp`, or `roles`                   | `tid`            | The v2.0 issuer and tokens; your API scopes in `AUTH_SCOPE` |

Check the names in a token of your provider: they depend on how you set it up.

Give the API an audience of its own, different from the id of any client, such as `AUTH_CLIENT_ID`. If they are
equal, the API also accepts the ID tokens of the client. The local provider does it:
its ID tokens have both audiences.

### Permissions

Each context declares its own permissions in `application/constants/`.

### Protect a new endpoint

A new endpoint of any transport needs a token with nothing to declare. To also
ask for a permission:

```ts
// On the method that handles the request
@RequirePermissions(ORDER_PERMISSIONS.write) // @jsisques/nestjs-kit/auth
@Post()
create() {}
// MCP tool, on the class
@RequirePermissions(ORDER_PERMISSIONS.write)
@McpTool()
export class OrderCreateTool {}
```

An MCP tool with no permission is open to any user with a token.

`@Public()` lets in anyone. In a REST controller, add also `@ApiBearerAuth()` and the errors 401, 403 and 503 to `@ApiProblems`, for the [OpenAPI document](#openapi-document).

Handlers of commands, queries and events read who calls from the execution
context:

```ts
import { currentExecutionContext } from "@jsisques/ddd-kit/application";

const { userId, tenantId } = currentExecutionContext()!;
```

### Session endpoints

The web app signs in through the api, which is the client of the provider and
keeps the refresh token in a cookie that JavaScript cannot read. They are public,
REST only, and only `POST`:

| Endpoint                      | Body              | Answer                                                          |
| ----------------------------- | ----------------- | --------------------------------------------------------------- |
| `POST /v1/auth/authorization` |                   | `{ url }`: where to send the user                               |
| `POST /v1/auth/sign-in`       | `{ code, state }` | `{ accessToken }`, and the refresh cookie                       |
| `POST /v1/auth/refresh`       |                   | `{ accessToken }`. 401 ends the session, and deletes its cookie |
| `POST /v1/auth/sign-out`      |                   | 204: revokes the refresh token, if it can, and deletes it       |

- The `Origin` of the request has to be the one of `AUTH_REDIRECT_URI`, else 403.
- A sign in that is not valid answers 401. It has 10 minutes to finish.
- The cookies are `HttpOnly`, `SameSite=Strict` and `Secure` (unless the web app
  is on http), with `Path=/api/v1/auth`: the path that the browser sees, through
  the `/api` of the web app. The refresh one ends with the browser session.
- Register `AUTH_REDIRECT_URI` in the provider, and let its client use the
  authorization code with PKCE, and refresh tokens.
- **Signing out does not close the session that the browser has in the
  provider**: the next sign in may not ask for a password.

## Logs

The app writes one JSON object per line to standard output, through
[pino](https://getpino.io). Entries written while a request is handled carry its
`correlationId`, and each command, query and batch of events is logged with its
outcome and duration.

## Metrics

They are off: without `METRICS_TOKEN` the app records nothing and `/metrics`
answers 404. With it, `GET /metrics` serves them in the format of
[Prometheus](https://prometheus.io) to who sends that token, and answers 401 to
anyone else. Use a long random one:

```sh
export METRICS_TOKEN=$(openssl rand -hex 32)
pnpm --filter @repo/api start

# In another terminal, with the same METRICS_TOKEN
curl -H "authorization: Bearer $METRICS_TOKEN" http://localhost:3000/metrics
```

| Metric                                                 | What it measures                                                             |
| ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `http_server_request_duration`                         | Seconds of each request, by method, status and route                         |
| `bus_message_duration`, `bus_message_total`            | Milliseconds and number of commands, queries and events, by name and outcome |
| `process_cpu_time_total`, `process_memory_usage`       | CPU seconds and resident memory, in bytes                                    |
| `v8js_memory_heap_used`, `nodejs_eventloop_time_total` | Heap in use, in bytes, and seconds of the event loop, active or idle         |

A transport can have one route for all its operations: tell them apart by the
name of the command or query.

An error of MCP may answer 200: when a
command or query fails, it is in `bus_message_total{outcome="error"}`.

No label has ids, tokens or the data of a request. Keep it so in your own metrics,
which you record by injecting `METRICS` of `@jsisques/nestjs-kit/cqrs`. Without
`METRICS_TOKEN` nothing provides it, so add `@Optional()`.

Each replica has its own metrics, which start from zero with it, so Prometheus
has to read them all. To send them elsewhere too, such as an OTLP collector, pass
[`readers`](https://github.com/JSisques/nestjs-kit#other-destinations) to
`MetricsModule.forRoot` in `core.module.ts`.

### See them in local

The `metrics` profile of the compose file starts Prometheus, reachable only from
this machine. It reads the app, on port 3000 of the machine, every 5 seconds.
Start it from a terminal with the same `METRICS_TOKEN`:

```sh
docker compose -f apps/api/docker-compose.yml --profile metrics up -d --wait
```

Open `http://localhost:9090/targets` to check that it reaches the app, and
`http://localhost:9090/query` to draw a query:

```promql
# Requests per second, by route
sum by (http_route) (rate(http_server_request_duration_count[1m]))

# Seconds that 95% of the requests stay under, by route
histogram_quantile(0.95, sum by (le, http_route) (rate(http_server_request_duration_bucket[1m])))

# Memory, in bytes
process_memory_usage
```

To stop only Prometheus, and also before starting it with another token, because
it keeps the one it was created with:

```sh
docker compose -f apps/api/docker-compose.yml rm -sf prometheus
```

## Traces

They are off: without `OTEL_EXPORTER_OTLP_ENDPOINT` the app starts no tracing and
sends nothing. With it, each request gives one
[OpenTelemetry](https://opentelemetry.io) trace, which says how long each part
took:

```text
POST
  OrderCreateHandler
    pg.query:BEGIN
    pg.query:INSERT
    pg.query:COMMIT
```

The value is the base URL of any destination that takes OTLP over HTTP, such as a
collector: the app adds `/v1/traces`. If it needs a credential, set
`OTEL_EXPORTER_OTLP_HEADERS`, such as `authorization=Bearer%20...`. To keep only
some of the traces, use
[`OTEL_TRACES_SAMPLER`](https://opentelemetry.io/docs/languages/sdk-configuration/general/).

Entries of the [logs](#logs) written inside a trace have its `trace_id`. Go from
the `x-correlation-id` of an answer to its logs, and from them to the trace.

No trace has bodies, tokens, the query string of the URL or the values of the SQL
statements, which are changed to `?`. They do have the path of the URL, the
address of the client and its `user-agent`, and the host, the system user and the
arguments of the process. Keep it so in your own spans, and
write values in a raw statement only between single quotes, or better as
parameters.

If the destination is down, the app keeps answering and loses those traces, with
no warning until it stops. To see why, set `OTEL_LOG_LEVEL=error`. On SIGTERM it sends the last
ones before it exits, and waits a few seconds at most.

`src/core/tracing/` starts the SDK. It has to be the first import of `main.ts`
after `reflect-metadata`: what is imported before it is not traced.

### See them in local

The `traces` profile of the compose file starts
[Jaeger](https://www.jaegertracing.io), reachable only from this machine. It
keeps the traces in memory:

```sh
docker compose -f apps/api/docker-compose.yml --profile traces up -d --wait
export OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
pnpm --filter @repo/api start
```

Send a request, open `http://localhost:16686` a few seconds later and look for
the service `api`. To stop
only Jaeger:

```sh
docker compose -f apps/api/docker-compose.yml rm -sf jaeger
```

## Structure

```text
src/
  main.ts, seed.ts, app.module.ts
  core/         what the kits do not cover: config, clock, database, tracing,
                authentication, HTTP setup, page sizes and the command that
                adds the example data
    core.module.ts      the technical setup of the app
    session/            the session of the web app
  contexts/
    contexts.module.ts  the list of the contexts
test/           end-to-end specs
```

The layers and file names are enforced by lint: `domain` depends on nothing,
`application` on `domain`, and `infrastructure` and `transport` on both, never
on each other. Transports only use the bus ports.

An aggregate is only built by its builder, and lint enforces it: handlers and
mappers inject the builder factory. `create()` builds nothing, it only records
the creation event, so a mapper does not call it.

A domain event carries plain values, always in `data`. Its class has only its
`EVENT_NAME`, with no constructor, and the aggregate records it with
`this.record(OrderUpdatedEvent, this.toPrimitives())`, which fills in the id, type
and version of the aggregate and the time. The `aggregateType` is the name of the
aggregate class, so a bundler must not minify the class names. Lint enforces the
shape of events.

Each transport declares its own response DTOs. A mapper writes them field by field. A new field in
the view model reaches an API only when someone adds it there, and each API can
answer something different: every field costs tokens to the model that reads MCP, for example.

Handlers are marked with `@CommandHandler`, `@QueryHandler` or `@EventHandler`, and MCP tools with `@McpTool()`. A command runs in one database transaction, and
its domain events are published after the commit.

Inside `src/`, only `./` is relative: modules of other folders are imported with
`@/`, the alias of `src/`. The build rewrites it to relative paths, and lint
rejects `../`.

`app.module.ts` only joins the modules, and `src/core/` never imports
`src/contexts/`.

Every module declares its groups as constants, and `@Module` only spreads them.
Lint enforces it, with a closed list of names, such as `COMMAND_HANDLERS`
or `INFRASTRUCTURE_REPOSITORIES`. Each transport has its own
constants, so it can be removed alone. A module looks like this:

```ts
const COMMAND_HANDLERS = [OrderCreateHandler];

const REST_CONTROLLERS = [OrderController];
const REST_PROVIDERS = [OrderRestMapper];

@Module({
  controllers: [...REST_CONTROLLERS],
  providers: [...COMMAND_HANDLERS, ...REST_PROVIDERS],
})
export class OrdersModule {}
```

## Add a context

From the root:

```sh
pnpm gen:context
```

It asks for the names, the fields, the operations and the transports, and whether to create the context in the web app too. It creates the context
with its specs and end-to-end tests, and adds it to the lists that need
it. The answers can also be
[arguments](../../packages/context-generator/README.md#arguments).

It then prints what is left. The first step is its migration: run
`pnpm --filter @repo/api db:migration:create`, read what it generates and apply it.

It does not write [example data](#example-data). It also only creates contexts: to add a field, an operation or a transport to one, follow
the steps below.

### Add a context by hand

1. Create `src/contexts/<name>/` with the folders above. Each
   artifact has its own folder, `<kind>/<name>/<name>.<suffix>.ts`; lint says
   which ones need a spec. Use cases start with the entity: `order-create`, not
   `create-order`. The class of a value object ends in `ValueObject`:
   `OrderTitleValueObject`, in `order-title.vo.ts`. The other names come from the
   file too, and tokens end in `_TOKEN`: `ORDER_READ_REPOSITORY_TOKEN`, in
   `order-read.repository.ts`. The input of a command has plain values, its
   constructor converts them to value objects, and the handler receives those.
   Convert them with `convertFields`: the answer
   is then an `INVALID_REQUEST` with a problem for each wrong field, whose
   `pointer` is its name in the input. Give the input the names of the request.
   No field of a command can be called `id`, which `Command` already has: an
   update calls it after its aggregate, such as `orderId`, and its input keeps `id`.
   Do not write again the fields of the aggregate: take the ones of an input from
   its primitives, and the ones of a method of the aggregate from its props, the
   only type that its file may declare. For an update, whose fields may be
   missing:

   ```ts
   // order-update.input.ts
   export type IOrderUpdateInput = Pick<IOrderPrimitives, "id"> &
     Partial<Pick<IOrderPrimitives, "title" | "content">>;

   // order.aggregate.ts
   update(changes: Partial<Pick<IOrderProps, "title" | "content">>): void {
   ```

2. Declare its `<name>.module.ts`, with [a constant for each group](#structure):
   the entities in `INFRASTRUCTURE_ENTITIES`, registered with
   `MikroOrmModule.forFeature` in `INFRASTRUCTURE_MODULES`; the handlers in
   `COMMAND_HANDLERS` and `QUERY_HANDLERS`; the repositories in
   `INFRASTRUCTURE_REPOSITORIES`; and the classes of each transport in its own,
   whose names start with the one of the transport. Declare the HTTP status of its exception
   codes with `HttpErrorsModule.forFeature`. A write repository
   extends `MikroOrmWriteRepository`, and a read one `MikroOrmReadRepository`.
   Every list declares its `defaultPageSize` and `maxPageSize` in each transport;
   without them it does not compile. Use `DEFAULT_PAGE_SIZE` and
   `MAX_PAGE_SIZE` of `src/core/pagination/`; a context that needs other limits
   declares its own in its `application/constants/`. Describe its REST endpoints in the [OpenAPI document](#openapi-document).
   The table comes from the name of the entity, which is the one of its file:
   `order-line.entity.ts`, `OrderLineEntity`, table `order_line`. Do not write
   `tableName`.
   Give its operations their [permissions](#protect-a-new-endpoint), and add them
   to the provider.
3. Add the module to `CONTEXT_MODULES`, in `src/contexts/contexts.module.ts`. If you
   want [example data](#example-data), add its `<name>.seed.ts`.
4. Run `pnpm --filter @repo/api db:migration:create`, read what it generates and
   apply it. Renaming an entity renames its table, and the generated migration
   drops the old one with its rows: rewrite it to rename the table and its
   primary key.
