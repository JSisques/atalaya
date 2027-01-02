# @repo/web

A [React](https://react.dev/) app for the `atalaya` monorepo: a
[Vite](https://vite.dev/) single page application with
[Tailwind CSS 4](https://tailwindcss.com/), on
[`@jsisques/react-kit`](https://github.com/JSisques/react-kit) and
[`@jsisques/ui-kit`](https://github.com/JSisques/ui-kit), organised by contexts
and linted by
[`@jsisques/eslint-config`](https://github.com/JSisques/eslint-config).

## Quick start

Start the API first, as [its README](../api/README.md#quick-start) says. Then,
from the repository root:

```sh
pnpm --filter @repo/web dev   # http://localhost:5173
```

Press "Continue with GitHub". The API needs
[a GitHub App](../api/README.md#github-app), and only its owner gets in.

## Commands

```sh
pnpm --filter @repo/web dev          # start the app in watch mode
pnpm --filter @repo/web build        # build to dist/
pnpm --filter @repo/web preview      # serve the built app
pnpm --filter @repo/web storybook    # the components, on http://localhost:6006
pnpm --filter @repo/web lint         # ESLint (zero warnings allowed)
pnpm --filter @repo/web check-types  # TypeScript type-check
pnpm --filter @repo/web test         # unit tests, no API
```

The tests with the real API, in a browser, are in [`apps/e2e`](../e2e/README.md).

## Board

`/`, or "Board" in the header, is the board of the issues and pull requests of
every active repository, in four columns: see [the MVP](../../docs/mvp.md). The
API gives it all at once, so the app filters it. On mobile it shows one column at a
time.

An issue moves to another column when it is dragged there, or with the select of
its card, which is the way of the keyboard and of touch. The move writes its status
to GitHub, and Done closes it. The card moves at once, and goes back if the API
fails. Pull requests do not move.

"New issue" creates one in an active repository, as a feature or a bug. The
repository starts chosen when the board is filtered by its project.

The title of an issue opens its panel: the description and the comments, as plain
text, the move to another column, "Close as completed", a form to comment and
"Edit" for the title and the description. Both are read from GitHub when the panel
opens. The board can still be used beside it, and on mobile it fills the screen.
The title of a pull request is a link to GitHub.

Every change is made in GitHub. If it fails, what was typed stays. When a new
issue or a comment gets no answer, the app says that GitHub may have done it:
look there before sending it again.

The filters are in the URL, so a reload, the back button and a shared link keep
them:

| Parameter                      | Filter                                  |
| ------------------------------ | --------------------------------------- |
| `filter[text][contains]=badge` | Search: title, project or `#number`     |
| `filter[project][eq]=ui-kit`   | Project, which is a repository          |
| `filter[notPlanned][eq]=true`  | Also the not planned and duplicate ones |

`page` and `pageSize` also appear there:
[`/list-state` of react-kit](https://github.com/JSisques/react-kit#list-state)
writes them, and the board does not use them.

## Projects

"Projects" in the header opens `/projects`: each active repository with its
current version, which links to GitHub, and how many days ago it was. The name of
a project opens its releases and tags, and several can be open.

The versions are the ones that [the worker](../worker/README.md#import-of-the-history)
stored: it reads each repository again one hour after it finished, so a new release
appears without importing again.

## Repositories

"Settings" in the header, for a signed in user, opens `/settings/repositories`:
the [repositories](../api/README.md#repositories) that the GitHub App sees, where
they are activated and deactivated. The API gives them all at once, so the app
filters, searches and pages them. Start the API with
[a GitHub App](../api/README.md#github-app) to see them.

## The `/api` proxy

The browser calls `/api/...`, and Vite (`dev` and `preview`) sends it to
`http://localhost:3000` without the `/api` prefix, so the API needs no CORS.

In production, [the image](#container-image) does the same.

## Sign in and out

The app signs in through the
[session endpoints of the API](../api/README.md#session-endpoints), with
[`/session` of react-kit](https://github.com/JSisques/react-kit#session). It has
no setting of GitHub: the API has them all.

- The access token is only in memory. The refresh token is in a cookie that
  JavaScript cannot read.
- "Continue with GitHub" sends the user to GitHub, which sends them back to
  `/auth/callback`. They then return to the page where they were.
- Only the owner gets in. For any other account the screen says so and offers
  "Use another account".
- A reload restores the session. If the server fails then, the screen offers to
  try again.
- After a 401, the app gets a new access token and repeats the call. If the API
  rejects the refresh, the screen says that the session ended.
- A 403 of any other call does not sign out: the screen says that the user has no
  permission.

`src/core/session/` has the session, which is in `useDependencies`. The specs
and the stories use `core/testing/fake-session.ts`. `SessionGate`, in the root
layout, shows the pages only to a user who signed in, and the `SignIn` screen to
the others. It is not what protects the data: the API is.

To [call the API](#call-the-api), use what `src/core/dependencies/` gives: it sends
the token. A client of your own needs `authorizationHeaders` and `session.refresh`
to do the same.

## Container image

`Dockerfile` builds the app and serves it with [Caddy](https://caddyserver.com),
on port 8080 and as a non-root user. The build context is the repository root:

```sh
docker build -f apps/web/Dockerfile -t atalaya-web .
```

To deploy it with the API, see [`infra/`](../../infra/README.md).
`Caddyfile` says what the server does:

- `/api` goes to `api:3000` without the prefix, with the address of the client in
  `X-Forwarded-For`. The one that the client writes is discarded.
- A path of the app answers `index.html`. A path under
  `/assets/`, or with a dot in its last part, is a file: if it does not exist, the
  answer is 404. **So the last part of a route cannot have a dot.**
- The files of `/assets/` have a hash in their name and are cached for a year. The
  others, such as `index.html`, are always checked, so an update reaches the
  browser when it loads the page.
- Every answer has the security headers, except the ones of the API, which has
  [its own](../api/README.md#security-headers-and-cors).
- On SIGTERM it goes on answering for 5 seconds, and each answer has
  `Connection: close`: the client opens the next connection to another replica.
  Without it, a request sent on a connection that is being closed is lost. Then it
  gives the requests in progress 10 seconds to finish. It is more than the 10 seconds
  that Docker gives by default, so the [deployments](../../infra/README.md) give it 30.

There is no `Strict-Transport-Security`: whatever serves HTTPS has to add it.

### Allow another domain

The `Content-Security-Policy` only allows the domain of the app, and nothing
inline: no `<script>` or `<style>` with content, no `style="..."` in the HTML and
no `eval`. The `style` prop of React works. To allow another domain, add it to the
directive that needs it, in `Caddyfile`, and build the image again:

```diff
-connect-src 'self';
+connect-src 'self' https://login.example;
```

| Directive     | For                                    |
| ------------- | -------------------------------------- |
| `connect-src` | `fetch`, WebSocket and `EventSource`   |
| `img-src`     | Images; `data:` allows the inline ones |
| `font-src`    | Fonts                                  |
| `script-src`  | Scripts                                |
| `style-src`   | Style sheets                           |
| `frame-src`   | Pages in an `<iframe>`; add it         |

Vite does not send these headers in development, so check the console of the
browser with the image too.

### Serve it in another way

A static host or a CDN also works. It has to do what the list above says, and
set the headers of `Caddyfile`.

## Call the API

The screens only see functions, types and errors (`ProblemDetailsError`), so they
do not know how the API is called.

With REST, the client is `core/dependencies/http-client.ts`. The types are in
`core/api/api.types.ts`, which is generated from the
[OpenAPI document](../api/README.md#openapi-document) of the API. After a change
there, run `pnpm run openapi` from the root: a field that is different then fails
`check-types` here. Do not edit that file.

## Theme

Set the variables that change in `src/styles.css`, after the imports:

```css
:root {
  --primary: oklch(0.45 0.12 155);
}

.dark {
  --primary: oklch(0.75 0.12 155);
  --primary-foreground: oklch(0.145 0 0);
}
```

The [README of ui-kit](https://github.com/JSisques/ui-kit#theme) lists them.

`src/core/theme/theme.ts` creates the theme with
[`/theme` of react-kit](https://github.com/JSisques/react-kit#theme). The app is
dark or light as the system says, and follows its changes, until the user
chooses with `ThemeToggle`. The choice is kept in `localStorage` and reaches the
other tabs.

## Languages and texts

The shared texts are in `src/shared/i18n/en.json` and `es.json`, and each
context has its own in `src/contexts/<name>/i18n/`. `src/i18n.ts` joins them,
with the ones of a context under its name. Both
languages need the same keys (a test checks it). The errors of the API are
translated by their `code`, with the texts of react-kit. The language is the
saved choice, then the one of the browser, and English when there is no text for
it.

To add a language, add its JSON file in each `i18n/` folder, add it to
`resources` and `supportedLngs` in `src/i18n.ts`, and add an `<option>` to
`src/shared/components/language-select/`.

## Structure

```text
src/
  main.tsx      builds the dependencies and renders the app
  app.tsx       providers and routes
  i18n.ts       starts the languages and joins the texts
  core/         dependencies, the session, logger, the theme and test providers
  shared/       components, hooks, the root layout and texts
  contexts/     one folder for each bounded context
```

The folders and file names are enforced by lint: see the
[frontend conventions](https://github.com/JSisques/eslint-config/blob/main/docs/contexts.md).
Every component, screen and layout has a spec and a story.

The hooks give the dependencies of `useDependencies`
(`src/core/dependencies/`) to the functions of `api/`. Each function uses the
client of its module, unless a spec or a story gives another one.

## Add a context

`pnpm gen:context`, from the root, creates it in the API and, with `--web`, here:
see
[how to add a context to the API](../api/README.md#add-a-context). It writes the
list with its dialogs, adds the route and joins the texts in both languages.

By hand, or for another screen:

1. Create `src/contexts/<name>/` with the folders that it needs.
2. Add the route of its screen in `app.tsx`.
3. Add its texts in its `i18n/` folder, and join them in `src/i18n.ts`.
