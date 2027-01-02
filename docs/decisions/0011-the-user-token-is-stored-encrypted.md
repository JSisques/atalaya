# ADR-0011: The user token is stored encrypted

- **Status:** Accepted
- **Date:** 2027-01-02

## Decision

- The API keeps the user token that GitHub gives at sign in, only for the owner, with its refresh token. One row for each user, in PostgreSQL.
- Both are encrypted with AES-256-GCM. The key is derived from the client secret of the GitHub App with HKDF.
- The API refreshes a token that ends before it writes. It stores the new one in a transaction of its own, with a lock on the row.
- Signing out of the last open session deletes the row.

## Context

- [ADR-0004](0004-people-and-ais-write-with-different-identities.md) says that the owner writes with the user token of the App.
- The tokens of GitHub expire after some hours, and a refresh token works only once.

## Alternatives

- **A token in a cookie of the browser.** The API stores nothing, but the secret leaves the server and goes in every request.
- **A personal access token in a variable.** It is a second secret to create and rotate by hand.
- **A key of its own for the encryption.** It is one more variable, and the client secret already protects the sessions.

## Consequences

- A copy of the database does not give the token without the client secret.
- Rotating the client secret means signing in again.
- The owner signs in again when the refresh token ends or GitHub refuses it.
