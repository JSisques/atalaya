# Atalaya

A personal dashboard and MCP server to see and move the work of my GitHub repositories from one place. GitHub is the source of truth; Atalaya keeps a copy, a log of observed facts and the projections built from it.

**Status:** the monorepo is in place, with its first business context in the API and the web app: the [repositories](apps/api/README.md#repositories) that Atalaya sees in GitHub, which are activated in [Settings](apps/web/README.md#repositories), their issues and pull requests in [the board](apps/web/README.md#board), their versions in [Projects](apps/web/README.md#projects), and the worker [imports the history](apps/worker/README.md#import-of-the-history) of the active ones as events. The [phase 0 spike](spikes/github-app/README.md) confirmed what a GitHub App can do, and the [MVP issues](https://github.com/JSisques/atalaya/milestones) come next.

- [MVP definition and phases](docs/mvp.md)
- [Decisions](docs/decisions/README.md)
- [Design system](design/system.md) and [screens](design/board/), which open in a browser
- [Phase 0 spike](spikes/github-app/README.md)

## What's inside

### Packages

- `@repo/context-generator`: the commands that create a bounded context in the API and in the web app, and another worker; see [its README](packages/context-generator/README.md)
- `@repo/eslint-config`: shared ESLint configurations (`base`, `next-js`, `nest` for DDD NestJS apps and `react` for React apps organised by contexts)
- `@repo/nest-scripts`: the commands to develop and check the build of the NestJS apps, instead of the Nest CLI; see [its README](packages/nest-scripts/README.md)
- `@repo/typescript-config`: shared `tsconfig.json`s

### Apps

- `@repo/api`: a [NestJS](https://nestjs.com/) DDD/CQRS API app with PostgreSQL, over REST, MCP, where the owner signs in with GitHub; see [its README](apps/api/README.md)
- `@repo/worker`: a [NestJS](https://nestjs.com/) app for scheduled tasks and background jobs, with [BullMQ](https://docs.bullmq.io/) on Redis and a DDD/CQRS base like the one of the API; see [its README](apps/worker/README.md)
- `@repo/web`: a [React](https://react.dev/) single page application with Tailwind CSS 4, that calls the API over REST, and signs in with GitHub; see [its README](apps/web/README.md)
- `@repo/e2e`: [Playwright](https://playwright.dev/) tests of the web app and the API together, in a browser; see [its README](apps/e2e/README.md)

### Infrastructure

- `infra/`: deployment files, one folder per target. Ready to use: Docker Compose on your own server and Kubernetes. AWS is a placeholder. See [its README](infra/README.md)

### Tooling

- [TypeScript](https://www.typescriptlang.org/) for static type checking
- [ESLint](https://eslint.org/) for linting
- [Prettier](https://prettier.io) for formatting
- [Husky](https://typicode.github.io/husky/) + [lint-staged](https://github.com/lint-staged/lint-staged) for git hooks
- [commitlint](https://commitlint.js.org/) for conventional commit messages
- [release-please](https://github.com/googleapis/release-please) for automated releases
- GitHub issue forms (bug report, feature request) with a required, testable acceptance-criteria section

## Requirements

- Node.js >= 24
- pnpm (declared via `packageManager`)

## Usage

```sh
pnpm install

pnpm dev           # run dev tasks; see the READMEs of the apps for the services that they need
pnpm build         # build all packages/apps
pnpm lint          # lint
pnpm check-types   # type-check
pnpm test          # unit tests
pnpm gen:context   # create a bounded context
pnpm gen:worker    # create another worker app
```

Run a task for a single package with a [Turbo filter](https://turborepo.dev/docs/crafting-your-repository/running-tasks#using-filters):

```sh
turbo build --filter=@repo/<app>
```

## Releases

Releases are automated with [release-please](https://github.com/googleapis/release-please): merging conventional commits into `main` opens or updates a release PR.

Each release also publishes the Docker images of the apps, and the one that makes the backups, in the GitHub Container Registry, for `linux/amd64` and `linux/arm64`, with the version and the commit as tags. Their names come from the repository, such as `ghcr.io/<owner>/<repository>-<app>`. If it fails, run the `Publish images` workflow of that release again. To deploy the images, see [Docker Compose](infra/compose/README.md) or [Kubernetes](infra/kubernetes/README.md).
