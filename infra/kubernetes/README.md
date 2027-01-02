# Deploy to Kubernetes

Runs on a cluster that you already have: the migrations, the API, the worker, the web app. The manifests use [Kustomize](https://kustomize.io), which comes with
`kubectl`.

```text
base/               the apps and their migrations
overlays/local/     a local cluster, with the services that the apps need
overlays/example/   a real cluster, to copy and adapt
deploy.sh           runs the migrations of an overlay and then updates its apps
```

The services that the apps use, such as PostgreSQL, are outside the cluster, or
already in it: only the local overlay runs them. Their backups and HTTPS are yours too: `compose.backup.yml` [makes the backups](../compose/README.md#back-up-another-postgresql), next to PostgreSQL.

Run every command of this page from this folder. They use the current context of
`kubectl`: check it with `kubectl config current-context`.

## Try it on a local cluster

You need Docker, `kubectl` and [kind](https://kind.sigs.k8s.io), with
about 4 GB of memory for Docker.

1. Create the cluster, and build the images into it:

   ```sh
   kind create cluster
   apps=(
     api
     worker
     web
   )
   for app in "${apps[@]}"; do
     docker build -f ../../apps/$app/Dockerfile -t atalaya-$app:local ../..
     kind load docker-image atalaya-$app:local
   done
   ```

2. Create the secret, with a password for the database:

   ```sh
   password=$(openssl rand -hex 16)
   kubectl create namespace atalaya
   secrets=(
     --from-literal=POSTGRES_PASSWORD="$password"
     --from-literal=DATABASE_URL="postgres://atalaya:$password@postgres:5432/atalaya"
     --from-literal=REDIS_URL=redis://redis:6379
     --from-literal=AUTH_CLIENT_SECRET=any
     --from-literal=GITHUB_APP_PRIVATE_KEY="$(openssl genrsa 2048 | base64 | tr -d '\n')"
   )
   kubectl -n atalaya create secret generic atalaya "${secrets[@]}"
   ```

3. Start the services, and deploy:

   ```sh
   kubectl apply -k overlays/local/services
   kubectl -n atalaya rollout status statefulset/postgres
   kubectl -n atalaya rollout status deployment/redis
   ./deploy.sh overlays/local
   ```

4. Reach them, each command in a terminal of its own:

   ```sh
   kubectl -n atalaya port-forward deployment/api 3000
   kubectl -n atalaya port-forward service/web 8080
   ```

5. Check it:

   ```sh
   curl http://localhost:3000/health/ready
   ```

   The client and the key of the overlay are made up, so nobody can sign in, and
   the [GitHub App](../../apps/api/README.md#github-app) is not connected. To sign
   in at `http://localhost:8080`, set the
   [settings of your App](../compose/README.md#the-github-app) in
   `overlays/local/kustomization.yaml`, and its client secret in the secret.

To try a change, build and load the images again with another tag instead of
`local`, set it in `newTag` of `overlays/local/kustomization.yaml` and run
`deploy.sh`. With the same tag, the cluster sees nothing new. `kind delete cluster` removes everything.

CI does this deployment in each pull request, with
[`check-kubernetes.sh`](../../.github/scripts/check-kubernetes.sh).

## Deploy to a real cluster

You need, all reachable from the cluster, a PostgreSQL and a Redis that deletes nothing when it has no memory left. You also need a [GitHub App](../compose/README.md#the-github-app), and the
[images of a release](../../README.md#releases).

1. Copy `overlays/example/`, for example to `overlays/production/`, and change in its
   `kustomization.yaml`:

   - `newName` of each image: the owner and the repository, in lowercase.
   - `newTag`: the version, without the `v`. It is in one place, the first one, and the
     others repeat it. The migrations use the image of their app.
   - The `AUTH_*`: the client id of the GitHub App, the id of your account and
     the redirect URI.
   - `GITHUB_APP_ID`, the id of the GitHub App, for the API and for the worker.
   - `count`: how many copies of the API run, each with its own connections to
     PostgreSQL. `web` has two, and accepts an entry like the one of `api`.
   - `namespace`, if you want another. The commands of this page use `atalaya`.

2. Create the namespace and its secret. **The passwords never go in the
   repository.** Write them in a file outside of it, one `NAME=value` for each line and
   without quotes, and delete it after:

   ```sh
   kubectl create namespace atalaya
   kubectl -n atalaya create secret generic atalaya --from-env-file=/path/to/the/file
   ```

   | Name                     | Required | Meaning                                                             |
   | ------------------------ | -------- | ------------------------------------------------------------------- |
   | `DATABASE_URL`           | yes      | URL of PostgreSQL                                                   |
   | `REDIS_URL`              | yes      | URL of Redis                                                        |
   | `AUTH_CLIENT_SECRET`     | yes      | Client secret of the GitHub App                                     |
   | `GITHUB_APP_PRIVATE_KEY` | yes      | Private key of the GitHub App, in base64 and in one line            |
   | `MCP_TOKEN`              | no       | Opens the [MCP](../../apps/api/README.md#mcp) of the API            |
   | `METRICS_TOKEN`          | no       | Turns on the [metrics](../../apps/api/README.md#metrics) of the API |

   Without the URL of the database or of Redis, the deployment stops at the
   migrations.
   Without the client secret or the key of the App, the API does not start,
   and without the key the worker does not either.

3. If the packages of the images are private, as GitHub can create them, give the
   cluster a token that has `read:packages`:

   ```sh
   kubectl -n atalaya create secret docker-registry ghcr \
     --docker-server=ghcr.io --docker-username=<user> --docker-password=<token>
   kubectl -n atalaya patch serviceaccount default \
     -p '{"imagePullSecrets":[{"name":"ghcr"}]}'
   ```

4. Deploy:

   ```sh
   ./deploy.sh overlays/production
   ```

**Always deploy with `deploy.sh`**: `kubectl apply -k` alone would start the new version
without waiting for its migrations. Do not run two deployments at the same time.

To change the configuration, edit the overlay and deploy.
The other variables of [the API](../../apps/api/README.md#environment-variables) go next to the `AUTH_*`.
The variables of [the worker](../../apps/worker/README.md#environment-variables) go in a `configMapGenerator` named `worker`.
After you change the secret, start the apps again:

```sh
kubectl -n atalaya rollout restart deployment api
kubectl -n atalaya rollout restart deployment worker
```

## Who can reach it

**Nothing is open to the outside**: there is no `Ingress`, and every service is
`ClusterIP`. Everything here serves plain HTTP.

From your computer, use a tunnel. The users can only sign in at the address of
`AUTH_REDIRECT_URI`, which here is `http://localhost:8080/auth/callback`:

```sh
kubectl -n atalaya port-forward service/web 8080
```

To open an app to others, put an `Ingress` or a `Gateway` with HTTPS in front of its
service, such as `web`.

> **Any pod of the cluster can reach the API**, over HTTP, and the health checks of the worker.
> The API asks for an access token, but its health checks and its session endpoints
> are public. If you share the cluster, limit it with a `NetworkPolicy`.

The API limits the requests of each address.

By default it sees the ones of the pods of `web`, so **all the users share the limit
of each one**. To count each user, add `TRUST_PROXY` next to the `AUTH_*`, with the
network of the pods of your cluster: the API then believes the address that they say,
and any pod can make one up. The web app also has to
[trust what you put in front of it](../compose/README.md#the-web-app), in its
`Caddyfile`.

Each replica [has its own count](../../apps/api/README.md#with-several-replicas).

## Update

1. Make a backup of the database, to be able to go back.
2. Change `newTag` and run `./deploy.sh` with your overlay.

The new pods replace the old ones one by one, once they are ready, without losing
requests. Meanwhile **the previous version runs on the new database**, so a migration
must not remove what it still uses.

If a migration fails, the script shows its logs and stops: the previous version is
still running. The jobs that ran stay until the next deployment:

```sh
kubectl -n atalaya logs job/api-migrations
kubectl -n atalaya logs job/worker-migrations
```

If the new version never becomes ready, the script fails after 10 minutes and the
previous one keeps answering. See why with `kubectl -n atalaya get pods` and
`kubectl -n atalaya logs deployment/<app>`.

## Go back to an earlier version

Set the earlier version in `newTag` and run `./deploy.sh` with your overlay.

**It does not undo the migrations**: the earlier version runs on the database of the
newer one. First read the migrations in between. If the earlier version cannot work with
them, [restore the backup](#restore-a-backup) before you run it.

## Restore a backup

It loses what was written after the backup. Stop first what uses the database:

```sh
kubectl -n atalaya scale deployment api --replicas=0
kubectl -n atalaya scale deployment worker --replicas=0
```

Then [restore it](../compose/README.md#restore-a-backup) in the server that makes the
backups, and run `./deploy.sh` with your overlay: it applies the migrations that are
newer than the backup, and starts the apps again.

## Remove everything

```sh
kubectl delete namespace atalaya
```

It also deletes the secret and, in the local overlay, the database. What is outside of
the namespace, such as a PostgreSQL, keeps its data.

## Add another worker

[`pnpm gen:worker`](../../apps/worker/README.md#add-a-context-or-a-worker) does not add
the new worker here. For `apps/example-worker`:

1. Copy `base/worker.yaml` to `base/example-worker.yaml`. Change the name `worker` to
   `example-worker`, the image to `atalaya-example-worker`, and the port to the one
   in its README. Add the file to `base/kustomization.yaml`.
2. In `base/migrations.yaml`, copy the job `worker-migrations` as
   `example-worker-migrations`, with the new image.
3. In the overlays, copy the entry of the image `atalaya-worker`, and the one of
   `worker` in `configMapGenerator`.
4. Add `example-worker` to the `apps` list of `deploy.sh`, to the one of
   `.github/scripts/check-kubernetes.sh`, and to
   [the one that builds the images](#try-it-on-a-local-cluster).
