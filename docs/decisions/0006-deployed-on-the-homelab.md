# ADR-0006: Atalaya runs on the homelab, on Kubernetes, and only its webhook is public

- **Status:** Accepted
- **Date:** 2027-01-01

## Decision

Atalaya has one environment, on the owner's [homelab](https://github.com/JSisques/homelab). It holds the real data, so it has backups from the first import.

| Piece | Choice |
|---|---|
| Apps | k3s, from the manifests in [`infra/kubernetes`](../../infra/kubernetes/README.md) and the images of each release |
| New versions | The cluster pulls them from Git. GitHub never connects to the homelab to deploy |
| Public URL | One hostname under `jsisques.net`, through a Cloudflare Tunnel, that only answers the exact path of the webhook. Anything else gets a 404 |
| Web, API and MCP | Only through the VPN of the homelab, on an internal hostname with HTTPS |
| PostgreSQL and Redis | Outside the cluster and only for Atalaya, so the cluster holds no data and can be rebuilt |
| Backups | Daily, next to PostgreSQL and not in the cluster, with an [encrypted copy](../../infra/compose/README.md#back-up-another-postgresql) outside the house |
| Secrets | In the `.env` of the homelab, never in Git. Its deploy agent creates the `atalaya` secret that the manifests read |

The secrets are `DATABASE_URL`, `REDIS_URL`, those of the sign-in, the private key of the GitHub App and the secret that signs its webhooks. The token of the tunnel belongs to the homelab, and the apps never get it.

**The cluster does not exist yet.** [homelab#343](https://github.com/JSisques/homelab/issues/343) builds and measures it, and chooses its tools. If it costs too much memory or upkeep, the fallback is [Docker Compose](../../infra/compose/README.md) in an LXC of its own, with the rest of this decision unchanged.

## Context

- GitHub must reach the webhook, and the homelab accepts nothing from the internet except its VPN.
- The event log can hold history that GitHub no longer has ([ADR-0002](0002-events-are-observed-facts.md)), so the data is not disposable, whatever the name of the environment.
- There is one user, who already has the VPN.
- The owner wants Kubernetes for the projects that he develops, also to learn it. One server does not need it.

## Alternatives

- **A VPS or a managed cloud.** More available, but with a monthly cost and outside the automation of the homelab.
- **Homelab for testing and production elsewhere.** A GitHub App has a single webhook URL, so it needs two Apps, for one user.
- **The whole app on the internet.** No VPN, and AIs in the cloud could use the MCP, but a flaw in the sign-in would expose the data of private repositories.
- **Only the periodic sync.** Nothing is public, but every change arrives late.
- **Opening a port in the router.** It shows the address of the house, and the tunnel does not need it.

## Consequences

- Cloudflare decrypts the webhooks, so it could read their content, also that of private repositories.
- The signature of each delivery is the only protection of the public path: it is checked before anything else is done with the delivery.
- If the house is offline, deliveries fail and GitHub does not retry them. The periodic sync adds what was missed ([#7](https://github.com/JSisques/atalaya/issues/7)).
- AIs that run in the cloud cannot use the MCP. Those on a computer with the VPN can.
- The migrations must still finish before the new version starts, as `deploy.sh` does today. The tool that pulls the versions has to keep that order.
- The webhook can be built and tested before the cluster exists, but receives nothing real until then.
- Moving is possible: restore the backup on another server, deploy the same images and change the DNS.

Review this decision if Atalaya gets more users, if the outages of the house become a problem, or if an AI in the cloud needs the MCP.
