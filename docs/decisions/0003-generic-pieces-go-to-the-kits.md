# ADR-0003: Generic pieces are built in the kits

- **Status:** Accepted
- **Date:** 2026-12-23

## Decision

What belongs to ddd-kit, nestjs-kit or react-kit is requested as an issue there, and Atalaya uses the published version. Atalaya keeps what is about GitHub or about its own domain.

## Alternatives

**Build in Atalaya and extract later.** Faster to start, but the owner prefers the kits to own these pieces from the beginning.

## Consequences

- Phases 1 and 2 wait for kit releases.
- Each issue asks only for what Atalaya needs.
- Periodic work runs in the worker, with the jobs module of nestjs-kit ([ADR-0005](0005-stack-from-scaffold.md)). Until 2027-01-01 this said `@nestjs/schedule`.
