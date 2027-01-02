# infra

Everything needed to deploy the monorepo, one folder per target.

| Folder                                | Contents                                    | Status          |
| ------------------------------------- | ------------------------------------------- | --------------- |
| [`compose/`](compose/README.md)       | A self-hosted server running Docker Compose | Ready           |
| [`kubernetes/`](kubernetes/README.md) | A Kubernetes cluster                        | Ready           |
| [`aws/`](aws/README.md)               | AWS                                         | Not implemented |

The local development services are not here: they are in the `docker-compose.yml`
of [the API](../apps/api/docker-compose.yml) and of [the worker](../apps/worker/docker-compose.yml).

## What every target must provide

- A PostgreSQL database, passed to each app that uses it as `DATABASE_URL`, and
  its [backups](compose/README.md#backups). A managed database has its own.
- A Redis that deletes nothing when it has no memory left
  (`maxmemory-policy noeviction`),
  passed to each app that uses it as `REDIS_URL`.
- The migrations of each app, run to completion before its new version starts, in
  any order. The apps never change the schema themselves.
- Time for the worker to finish its running jobs after SIGTERM.
- 30 seconds for the API [to stop](../apps/api/README.md#stop) and for [the web app](../apps/web/README.md#container-image) after SIGTERM.
- `GET /health/live` as the liveness check and `GET /health/ready` as the
  readiness check.
- The web app on one domain with the API, which it calls through `/api`. Its image
  sends that path to `api:3000`.
- The address of the proxies in front of the API, as
  [`TRUST_PROXY`](../apps/api/README.md#behind-a-proxy).
- A [GitHub App](../apps/api/README.md#github-app), and the
  [settings of the sign in](../apps/api/README.md#authentication) in the API.
- HTTPS in front of the web app and the API.
- No public access to PostgreSQL, to Redis, or to the port of the worker, which only has the health checks.

## Images

Each app owns its `Dockerfile`, next to its code; the targets here build and run
them. The only image of a target is the one of the
[backups](compose/README.md#backups). The ones of the apps:

- [The API](../apps/api/README.md#container-image)
- [The web app](../apps/web/README.md#container-image)
- [The worker](../apps/worker/README.md#container-image)

CI builds and starts them in each pull request, with
[`check-images.sh`](../.github/scripts/check-images.sh), and
[each release publishes them](../README.md#releases). To add one, add its service
to `compose/compose.yml` and to `compose/compose.images.yml`, and its manifests to `kubernetes/`.
