# Draft issues for the kits

Not published. Delete this file once they are.

Already covered, nothing to open: react-kit [#4](https://github.com/JSisques/react-kit/issues/4) (session) and [#7](https://github.com/JSisques/react-kit/issues/7) (list state in the URL), scaffold [#26](https://github.com/JSisques/scaffold/issues/26) (web app) and [#37](https://github.com/JSisques/scaffold/issues/37) (authentication).

---

## 1. nestjs-kit, new issue

**Title:** `[enhancement]: add a PostgreSQL event store to the MikroORM module`
**Labels:** `enhancement`, `persistence`

### Problem statement

ddd-kit defines `IEventStore`, but its only adapter is in memory. An application that keeps events and rebuilds its projections from them has nowhere durable to store them. [Atalaya](https://github.com/JSisques/atalaya) needs it for its first phase.

### Proposed solution

An `IEventStore` adapter on PostgreSQL in `/mikro-orm`, next to the outbox and the inbox, with its table owned the same way as theirs.

**Acceptance criteria**

- [ ] `append`, `read` and `readAll` behave as the port documents, tested in CI against a real PostgreSQL
- [ ] Two simultaneous appends to one stream at the same version: one is stored and the other rejects with `VersionConflictException`
- [ ] A reader that resumes from its last position never skips an event, even when a transaction with a lower position commits after one with a higher position
- [ ] An append inside a unit of work is rolled back with it
- [ ] The README explains how to create the table

**Out of scope:** snapshots, and running the projections.

### Affected module

mikro-orm

---

## 2. nestjs-kit [#8](https://github.com/JSisques/nestjs-kit/issues/8) (auth), comment

Atalaya needs this module for its second phase. What it needs from it:

- Two kinds of credentials in one application: the session of the web, and a token for the MCP.
- The application provides each `IAuthenticator`. Atalaya signs in with GitHub, so it does not need the kit to ship a JWT authenticator.
- The principal says which credential was used, because the MCP and the web write to GitHub with different identities.

---

## 3. scaffold, new issue

**Title:** `[enhancement]: Use nestjs-kit and the current ddd-kit in the api`
**Label:** `enhancement`

### Problem statement

`apps/api` pins an old ddd-kit and does not use nestjs-kit. A project created from it starts with its own version of pieces the kit already has.

### Proposed solution

Upgrade ddd-kit, and replace what nestjs-kit covers with its modules: `/context`, `/logging`, `/cqrs`, `/http`, `/health`, `/mikro-orm` and `/mcp`. It waits for the nestjs-kit release that includes the last two.

**Acceptance criteria**

- [ ] The api uses a ddd-kit version that nestjs-kit accepts as a peer
- [ ] No code in `apps/api/src/core` repeats what a nestjs-kit module does
- [ ] The existing unit and e2e tests pass, changed only where a documented difference of the kit requires it

### Affected layer

infrastructure

---

## 4. nestjs-kit, new issue

**Title:** `[enhancement]: support ddd-kit 0.5`
**Label:** `enhancement`

### Problem statement

The peer range is `^0.3.0`, which excludes the published 0.5.0. react-kit asks for `^0.4.0`, so an application with both kits cannot use one version of ddd-kit.

### Proposed solution

Move the peer range to `^0.5.0`, ideally before publishing 0.2.0.

**Acceptance criteria**

- [ ] The kit installs next to ddd-kit 0.5.0 without a peer warning
- [ ] The tests run against ddd-kit 0.5.0

### Affected module

not sure

---

## Owner's actions

- Publish nestjs-kit 0.2.0 ([release PR #26](https://github.com/JSisques/nestjs-kit/pull/26)): `/mikro-orm` and `/mcp` are finished and only wait for it.
