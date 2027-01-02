# @repo/api

A [NestJS](https://nestjs.com/) API app for the `atalaya` monorepo: a DDD/CQRS
base on [`@jsisques/ddd-kit`](https://github.com/JSisques/ddd-kit) and
[`@jsisques/nestjs-kit`](https://github.com/JSisques/nestjs-kit), with
PostgreSQL and [MikroORM](https://mikro-orm.io/), served over the [transports](#endpoints) below, and linted by
[`@jsisques/eslint-config`](https://github.com/JSisques/eslint-config).
Only its owner can use it, and signs in with GitHub: see
[Authentication](#authentication).

`ddd-kit` defines the framework-free contracts. `nestjs-kit` connects them to
NestJS: request context, JSON logs, buses, problem details, health checks,
persistence and the transports. The app only configures those
modules, in `src/core/core.module.ts`.

## Quick start

From the repository root:

```sh
pnpm install
docker compose -f apps/api/docker-compose.yml up -d --wait     # PostgreSQL
cp apps/api/.env.example apps/api/.env
pnpm --filter @repo/api db:migrate
pnpm --filter @repo/api build
pnpm --filter @repo/api start
```

Before you start it, fill in the file that you copied with what your
[GitHub App](#github-app) gives.

## Environment variables

The app reads them from the process environment and fails at startup when one is
missing or invalid. `dev`, `start` and `db:*` also read them from
`apps/api/.env`, if it exists. A variable that is already in the environment
wins. Git ignores that file, and the image does not have it.

| Variable                      | Required | Meaning                                                                                  |
| ----------------------------- | -------- | ---------------------------------------------------------------------------------------- |
| `AUTH_CLIENT_ID`              | yes      | Client id of the [GitHub App](#github-app)                                               |
| `AUTH_CLIENT_SECRET`          | yes      | A client secret of the [GitHub App](#github-app). See [authentication](#authentication)  |
| `AUTH_OWNER_ID`               | yes      | Numeric id of the only GitHub account that can [sign in](#authentication)                |
| `AUTH_REDIRECT_URI`           | yes      | The `/auth/callback` of the web app. Its origin is the only one that can use the session |
| `DATABASE_URL`                | yes      | `postgres://` or `postgresql://` URL                                                     |
| `GITHUB_API_URL`              | no       | URL of the API of GitHub, `https://api.github.com` by default. Only the tests set it     |
| `GITHUB_APP_ID`               | yes      | Id of the [GitHub App](#github-app)                                                      |
| `GITHUB_APP_PRIVATE_KEY`      | yes      | Private key of the [GitHub App](#github-app), in PEM and then in base64, in one line     |
| `GITHUB_URL`                  | no       | URL of the pages of GitHub, `https://github.com` by default. Only the tests set it       |
| `MCP_TOKEN`                   | no       | Opens the [MCP](#mcp), which takes only this token                                       |
| `METRICS_TOKEN`               | no       | Turns on the [metrics](#metrics); reading them needs it                                  |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | no       | Turns on the [traces](#traces) and says where they go                                    |
| `PORT`                        | no       | Listening port, `3000` by default                                                        |
| `RATE_LIMIT`                  | no       | [Requests per minute](#rate-limit) that each client can send, `100` by default           |
| `TRUST_PROXY`                 | no       | [Proxies](#behind-a-proxy) that say the address of the client, none by default           |

The migrations need only `DATABASE_URL`. The app does not call GitHub when it
starts.

Docker Compose starts a local PostgreSQL with throwaway credentials, reachable
only from this machine. To deploy the app,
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
The [board](#board) also needs the migrations of the
[worker](../worker/README.md#migrations) applied.

It needs no GitHub: `test/fake-github.ts` starts one, which also signs people in,
with a key made for the run.

## GitHub App

The API reads GitHub as a [GitHub App](https://docs.github.com/en/apps), through
its REST API. What it can see comes from the permissions of the App, which are
set in GitHub, and from the repositories of its installation. The App is private,
so it has one installation at most.

To [move a card](#move-a-card) and to [work with issues](#work-with-issues), the
App needs the repository permission **Issues** set to read and write. The web app
does both with the token of the owner, and the [MCP](#mcp) with the one of the
installation, so GitHub shows who did it
([ADR-0004](../../docs/decisions/0004-people-and-ais-write-with-different-identities.md)).

The App is also how the owner [signs in](#authentication). In its settings:

1. Add the value of `AUTH_REDIRECT_URI` as a **Callback URL**, such as
   `http://localhost:5173/auth/callback`.
2. Copy the **Client ID** to `AUTH_CLIENT_ID`. It is not the App ID.
3. **Generate a new client secret** and copy it to `AUTH_CLIENT_SECRET`.

`AUTH_OWNER_ID` is the id of your account, not its name:

```sh
gh api user --jq .id
```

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

The repositories then answer `GITHUB_APP_NOT_CONNECTED`. Signing in still needs
the client id and secret of a real App.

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
other endpoint needs an [access token](#authentication), but the [MCP](#mcp),
which has its own token.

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

### Board

The issues and pull requests of every active repository, read from the tables of
the [worker](../worker/README.md), which therefore needs its migrations applied.
Reading the board does not call GitHub; moving a card, and working with its
issue, does.

| Endpoint                          | Permission    | Answer                                                                                  |
| --------------------------------- | ------------- | --------------------------------------------------------------------------------------- |
| `GET /v1/board`                   | `board.read`  | `{ items }`: every card, newest first. Not paginated                                    |
| `POST /v1/board/moves`            | `board.write` | 204. The body is `{ id, column }`                                                       |
| `POST /v1/board/issues`           | `board.write` | 201 `{ id, project, number }`. The body is `{ repositoryId, type, title, description }` |
| `GET /v1/board/issues/detail?id=` | `board.read`  | `{ id, title, description, author, comments, commentCount }`, read from GitHub          |
| `PATCH /v1/board/issues`          | `board.write` | 204. The body is `{ id, title?, description? }`, with at least one of them              |
| `POST /v1/board/comments`         | `board.write` | 204. The body is `{ id, body }`                                                         |

Each item is an issue or an open pull request that closes none, with its
`column`: `backlog`, `in-progress`, `in-review` or `done`. A closed issue is in
`done` for 14 days, whatever its close reason. Each issue has the pull requests
that close it. The release pull request of release-please is left out.

#### Move a card

`id` is the one of the card, and `column` is `backlog`, `in-progress`,
`in-review` or `done`. The API sets the native status of the issue in GitHub, as
the owner. GitHub closes the issue when it moves to `done`, and reopens it when it
moves out. A card that is already in the column is not written.

| Code                      | Status | When                                                               |
| ------------------------- | ------ | ------------------------------------------------------------------ |
| `BOARD_ITEM_NOT_FOUND`    | 404    | The `id` is not an issue on the board, such as a pull request      |
| `GITHUB_SIGN_IN_REQUIRED` | 403    | There is no token of the owner that GitHub takes. Sign in again    |
| `GITHUB_MOVE_REJECTED`    | 422    | GitHub refused the change, or the repository has no statuses       |
| `GITHUB_MOVE_FAILED`      | 503    | GitHub did not answer in 5 seconds, limited the requests or failed |

The worker reads GitHub again only every hour, and the API does not write its
tables. So the API keeps the move in its table `issue_move`, and the board shows
it while the row of the worker is still the one of the move, for 2 hours at most.
See [ADR-0012](../../docs/decisions/0012-the-board-shows-a-move-before-the-worker-reads-it.md).

#### Work with issues

Everything is done in GitHub with the token of the owner, so he is the author.
To close an issue, [move it](#move-a-card) to `done`.

- A new issue needs the `id` of an active repository, and its `type` is `feature`
  or `bug`, which gives the label `enhancement` or `bug`.
- The title is trimmed and has 1 to 256 characters. A description and a comment
  have at most 65536, are sent as typed, and a comment has some text. An empty
  description in an edit deletes it.
- The detail has the last 100 comments, oldest first, and `commentCount` says how
  many there are. An `author` is `null` for a deleted account.

| Code                         | Status | When                                                                                  |
| ---------------------------- | ------ | ------------------------------------------------------------------------------------- |
| `BOARD_ITEM_NOT_FOUND`       | 404    | The `id` is not an issue on the board                                                 |
| `BOARD_REPOSITORY_NOT_FOUND` | 404    | The `repositoryId` is not an active repository of the installation                    |
| `GITHUB_SIGN_IN_REQUIRED`    | 403    | There is no token of the owner that GitHub takes. Sign in again                       |
| `GITHUB_ISSUE_REJECTED`      | 422    | GitHub refused the request, or did not give the issue                                 |
| `GITHUB_ISSUE_UNCONFIRMED`   | 503    | A new issue or comment was sent with no valid answer, or the new issue was not stored |
| `GITHUB_ISSUE_FAILED`        | 503    | Any other failure, such as no answer in 5 seconds to an edit or to the detail         |

After `GITHUB_ISSUE_UNCONFIRMED`, GitHub may have the issue or the comment: look
there before you send it again. The API never sends it again by itself.

The API stores no description and no comment. It keeps a new issue in its table
`issue_creation` until the worker reads it, and a new title in `issue_rename`
while the worker has the former one, both for 2 hours at most. See
[ADR-0013](../../docs/decisions/0013-the-board-shows-new-issues-and-titles-before-the-worker-reads-them.md).

A JSON body can have 512 kB, and a longer one is answered 413.

### Projects

Each active repository with its current version, releases and tags, read from the
tables of the [worker](../worker/README.md), which therefore needs its migrations
applied. The worker reads GitHub every hour, so a new release appears without
importing again. The list of repositories is read from GitHub at each request.

| Endpoint           | Permission      | Answer                                                                                  |
| ------------------ | --------------- | --------------------------------------------------------------------------------------- |
| `GET /v1/projects` | `projects.read` | `{ items }`: every active repository, by name, also one with no versions. Not paginated |

Each item is `{ id, name, url, currentVersion, releases, tags }`, with the releases
`{ tag, name, prerelease, url, publishedAt }` and the tags `{ name, url, taggedAt }`,
newest first; on equal dates, the higher version first.

`currentVersion` is `{ tag, url, date }`, of:

1. The newest full release.
2. With none, the newest prerelease.
3. With no release, the newest tag.
4. With none of these, it is `null`.

An edited release, such as a prerelease turned into a full one, is not updated,
and neither is [a deleted one](../worker/README.md#what-github-does-not-let-us-recover).

It answers 503 as [Repositories](#repositories) does.

### MCP

It lets an AI read the board and the projects, and work with the issues. It has a token of its own, `MCP_TOKEN`, and answers
401 to a request without it, also to one with an [access token](#authentication).
That token opens nothing else. While the variable is unset, it rejects everyone.

| Tool                            | Answer                                                                                          |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| `board-item-count-by-column`    | How many cards each project has in each column of the [board](#board)                           |
| `board-item-find-issues`        | The issues, with their column, their status in GitHub and the pull requests that close them     |
| `board-item-find-pull-requests` | The pull requests, with their state and the issues that they close. The release one is left out |
| `project-find-all`              | The [projects](#projects), with the same data as REST. It takes no argument                     |

`project-find-all` needs the permission `projects.read`, and reads the list of
repositories from GitHub. It fails with the codes of [Repositories](#repositories).

The other three need the permission `board.read` and do not call GitHub. They see what the
board has: a closed issue, for 14 days, and a pull request, while it is open or
closes one of those issues. They have the filters of the board of the web app, all
of them optional:

| Filter       | Cards that it gives                                                      |
| ------------ | ------------------------------------------------------------------------ |
| `text`       | The ones with the text in their title, project or `#number`, in any case |
| `project`    | The ones of the project with that exact name                             |
| `notPlanned` | With `true`, also the issues closed as not planned or as duplicates      |

A pull request that closes an issue has no card, so the filters look at the issue,
and the answer only names the issues that match.

These need the permission `board.write` and change GitHub at once, with no
confirmation. GitHub shows the App as the author, and the owner does not need to be
signed in. None of them deletes anything.

| Tool                 | What it does                                                             | Input                                             |
| -------------------- | ------------------------------------------------------------------------ | ------------------------------------------------- |
| `board-item-create`  | Creates an issue, and answers its `id`, `project` and `number`           | `repositoryName`, `type`, `title`, `description?` |
| `board-item-edit`    | Changes the title, or the whole description, which cannot be left empty  | `id`, `title?`, `description?`                    |
| `board-item-comment` | Comments an issue                                                        | `id`, `body`                                      |
| `board-item-move`    | [Moves](#move-a-card) an issue to a column, which can close or reopen it | `id`, `column`                                    |
| `board-item-close`   | Closes an issue as completed, as a move to `done`                        | `id`                                              |

The `id` is the one that `board-item-find-issues` gives. The values have the rules
of [Work with issues](#work-with-issues), and the errors have the same codes, but
the App never gets `GITHUB_SIGN_IN_REQUIRED`: when it has no installation or GitHub
refuses it, the answer is `GITHUB_ISSUE_FAILED` or `GITHUB_MOVE_FAILED`.

A `repositoryName` has no owner and can be approximate. The API takes the active
repository with that name; else the one with the same letters, as `dddkit` for
`ddd-kit`; else the one that has every word, as `nest kit` for `nestjs-kit`. It
creates nothing in these cases:

| Code                         | Status | When                                                                     |
| ---------------------------- | ------ | ------------------------------------------------------------------------ |
| `INVALID_REQUEST`            | 400    | There is no `repositoryName`                                             |
| `BOARD_REPOSITORY_AMBIGUOUS` | 409    | It can be several repositories. The message has their names              |
| `BOARD_REPOSITORY_NOT_FOUND` | 404    | No active repository is like it, or the one with that name is not active |

#### Connect a client

Give the API a long random token, and start it again:

```sh
echo "MCP_TOKEN=$(openssl rand -hex 32)" >> apps/api/.env
```

Any client of streamable HTTP can connect, with the URL and the token in the
header `Authorization: Bearer <token>`. The URL is `http://localhost:3000/mcp` in
local. Deployed, it is `/api/mcp` on the domain of the web app, such as
`https://app.example/api/mcp`, and the client needs to reach that domain.

In [Claude Code](https://code.claude.com/docs/en/mcp), with the token in the
variable `MCP_TOKEN` of the terminal:

```sh
claude mcp add --transport http atalaya http://localhost:3000/mcp \
  --header "Authorization: Bearer $MCP_TOKEN"
```

For the clients that read a JSON file, such as Cursor
in `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "atalaya": {
      "url": "http://localhost:3000/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

The client keeps the token, so do not commit that file. To take the access away,
change `MCP_TOKEN` and start the API again.

#### Protocol

`POST /mcp`, stateless streamable HTTP. A request with an
`Origin` header, which browsers send, is
answered 403: to let a web page call it, see
[Security headers and CORS](#security-headers-and-cors).

Each request carries one message. A JSON-RPC batch is answered 400 and runs no
tool, even with a single message in it.

## Authentication

Atalaya has one user: its owner. He signs in with the OAuth of the
[GitHub App](#github-app), and the API lets in only the account whose numeric id
is `AUTH_OWNER_ID`. Any other gets 403 (`ACCOUNT_NOT_ALLOWED`), and its token is
not stored.

The API keeps the token that GitHub gives to the owner, to
[move cards](#move-a-card) and [work with issues](#work-with-issues) as the owner
([ADR-0011](../../docs/decisions/0011-the-user-token-is-stored-encrypted.md)):

- The table `github_token` has one row. The tokens are encrypted with a key
  derived from `AUTH_CLIENT_SECRET`, so after rotating that secret the owner has
  to sign in again.
- A token that ends is refreshed before it is used. The App can also have the
  expiration of user tokens off.
- Signing out of the last open session deletes the row.

The API then gives its own:

- An **access token**, a JWT of 5 minutes that each request carries in
  `Authorization: Bearer <token>`. It is signed with a secret derived from
  `AUTH_CLIENT_SECRET`, so rotating that secret ends the access tokens.
- A **refresh token**, in a cookie, which opens a session of 30 days since its
  last use. The database has only its hash.

| Answer | When                                   |
| ------ | -------------------------------------- |
| 401    | No token, or one that is not valid     |
| 403    | Without the permission of an operation |

The [MCP](#mcp) takes none of these, but its own token, and has the permissions of
the owner.

Checking a token does not call GitHub. Changing `AUTH_OWNER_ID` ends the access
tokens and the sessions of the former owner. Over MCP, a missing permission is a
failed call of the tool.

To call the API without the web app, sign in to it and copy the `accessToken`
that `POST /v1/auth/refresh` answers, in the network tools of the browser.

### Permissions

Each context declares its own permissions in `application/constants/`. The owner
has all of them.

### Protect a new endpoint

A new endpoint of any transport needs its token with nothing to declare. To also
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

An MCP tool with no permission is open to anyone with the token of the MCP.

`@Public()` lets in anyone. In a REST controller that is not public, add also
`@ApiBearerAuth()` and the errors 401 and 403 to `@ApiProblems`, for the
[OpenAPI document](#openapi-document).

Handlers of commands, queries and events read who calls from the execution
context. `userId` is the id of the GitHub account, and `tenantId` is `null`:

```ts
import { currentExecutionContext } from "@jsisques/ddd-kit/application";

const { userId, tenantId } = currentExecutionContext()!;
```

### Session endpoints

The web app signs in through the API, which keeps the refresh token in a cookie
that JavaScript cannot read. They are public, REST only, and only `POST`:

| Endpoint                      | Body              | Answer                                                          |
| ----------------------------- | ----------------- | --------------------------------------------------------------- |
| `POST /v1/auth/authorization` |                   | `{ url }`: where to send the user                               |
| `POST /v1/auth/sign-in`       | `{ code, state }` | `{ accessToken }`, and the refresh cookie                       |
| `POST /v1/auth/refresh`       |                   | `{ accessToken }`. 401 ends the session, and deletes its cookie |
| `POST /v1/auth/sign-out`      |                   | 204: ends the session and deletes its cookie                    |

- The `Origin` of the request has to be the one of `AUTH_REDIRECT_URI`, else 403.
- A sign in that is not valid answers 401. It has 10 minutes to finish.
- A sign in of another account answers 403 (`ACCOUNT_NOT_ALLOWED`) and opens no
  session.
- A sign in answers 503 (`PROVIDER_UNAVAILABLE`) when GitHub fails, takes over 5
  seconds or rejects the client id or secret. Refresh and sign out do not call
  GitHub.
- The cookies are `HttpOnly`, `SameSite=Strict` and `Secure` (unless the web app
  is on http), with `Path=/api/v1/auth`: the path that the browser sees, through
  the `/api` of the web app. The refresh one lasts 30 days, and each refresh
  renews it.
- Signing out ends the session at once, but its access token works until it
  expires, 5 minutes at most. Signing out of the last open session also deletes
  the token of GitHub.
- **Signing out does not sign the browser out of GitHub.** The next sign in asks
  which account to use.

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
   Give its operations their [permissions](#protect-a-new-endpoint).
3. Add the module to `CONTEXT_MODULES`, in `src/contexts/contexts.module.ts`. If you
   want [example data](#example-data), add its `<name>.seed.ts`.
4. Run `pnpm --filter @repo/api db:migration:create`, read what it generates and
   apply it. Renaming an entity renames its table, and the generated migration
   drops the old one with its rows: rewrite it to rename the table and its
   primary key.
