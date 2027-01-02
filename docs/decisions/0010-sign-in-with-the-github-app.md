# ADR-0010: The owner signs in with the GitHub App

- **Status:** Accepted
- **Date:** 2027-01-02

## Decision

- The API signs in with the OAuth of the GitHub App, and lets in only the account whose numeric id is `AUTH_OWNER_ID`.
- It keeps its own sessions, in PostgreSQL. One ends 30 days after its last use, or when the owner signs out.
- It reads the account with the token that GitHub gives. Since [ADR-0011](0011-the-user-token-is-stored-encrypted.md) it keeps the token of the owner, and drops any other.

## Context

- GitHub is not an OpenID Connect provider for its users, so the sign in of [scaffold](0005-stack-from-scaffold.md) cannot use it directly.
- [ADR-0004](0004-people-and-ais-write-with-different-identities.md) needs the user token of the App later, to write as the owner.

## Alternatives

- **Dex or Keycloak as a broker.** It keeps the OpenID Connect code, but it is another service to run, and the API still has to check who the owner is.
- **A stateless refresh token.** It needs no table, but signing out would not end it.

## Consequences

- Every permission belongs to the owner.
- Storing the user token comes with the first write to GitHub.
- The OpenID Connect provider of scaffold is gone, so its later changes to authentication no longer apply.
