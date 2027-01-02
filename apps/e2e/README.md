# @repo/e2e

Tests of the [web app](../web/README.md) and the [API](../api/README.md) together,
with [Playwright](https://playwright.dev/) in a real browser and PostgreSQL. They
fail when both apps pass their own tests but do not understand each other: another
path, another field or an error that is not shown.

They only cover the main paths. The details belong to the tests of each app, which
are faster.

## Run them

With Docker running, from the root of the repository:

```sh
pnpm install
pnpm --filter @repo/e2e test:e2e
```

The command builds both apps and the worker, downloads Chromium the first time, starts the
PostgreSQL of
[`apps/api/docker-compose.yml`](../api/docker-compose.yml), applies the migrations of
the API and of the worker, and runs the tests. Then it stops the apps, and leaves the containers running.

The variables of the API are in `playwright.config.ts`, and win over the ones of
its `.env`.

The API does not call GitHub: `fake-github.ts` answers as it, on the port 4010.
It signs in at once, as the owner unless a test sets the cookie
`github_account` to `other`, and has made-up repositories.

- **Stop `pnpm dev` first.** The tests run against the builds, on the ports 3000,
  4010 and 4173, and fail if something else uses them.
- **`Caddyfile` is not tested.** `vite preview` serves the web app, with
  [the same proxy as in development](../web/README.md#the-api-proxy).

To see the browser step by step, after a first run:

```sh
pnpm --filter @repo/e2e exec playwright test --ui
```

The worker does not run: the tests of the board and the projects store the rows
that it would write, in its `issue`, `pull_request`, `release` and `tag` tables,
with `psql` in the PostgreSQL container.

## When one fails

Its trace has each step, with the page and the requests. In local, the output says
the command that opens it. In CI, download `playwright-traces` from the summary of the
run, unzip it and open the `trace.zip` of the test:

```sh
pnpm --filter @repo/e2e exec playwright show-trace /absolute/path/to/trace.zip
```

## Add a test

Add it to `tests/<context>.spec.ts`:

- Sign in as the owner with `signIn` of `tests/session.ts`. Each test has its own session, so
  one that signs out does not break the others.
- Find the elements by role and text (`getByRole`, `getByText`), as a person does.
- Do not wait a fixed time: `await expect(...)` waits for what has to happen.
- Create the data that the test needs, with a random text in it, and filter by that
  text. The database keeps the data of other runs, and the tests run in parallel.
