# ADR-0004: The owner and the AIs write with different identities

- **Status:** Accepted
- **Date:** 2026-12-23

## Decision

Both go through one GitHub App. The web writes with the owner's user token, so GitHub shows him as the author. The MCP writes with the installation token, so GitHub shows the App.

## Context

GitHub [attributes a change](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/about-authentication-with-a-github-app) according to the type of token.

## Consequences

- The history of an issue shows what an AI did.
- Atalaya stores and refreshes the owner's user token, which is a secret.
