# Phase 0: what can a GitHub App do?

Throwaway code. It answers these questions before the design depends on them:

1. Can an App read and set the native issue statuses?
2. Do its own changes come back as webhooks, and how do they identify the author?
3. Does a comment made by the App say so?

It needs no public URL: GitHub logs every delivery, even failed ones, and the script reads that log.

## Run it

1. Register the App with [this prefilled form](https://github.com/settings/apps/new?name=atalaya-board&url=https%3A%2F%2Fgithub.com%2FJSisques%2Fatalaya&public=false&webhook_active=true&webhook_url=https%3A%2F%2Fexample.com%2Fatalaya&issues=write&pull_requests=read&contents=read&metadata=read&events[]=issues&events[]=issue_comment&events[]=pull_request&events[]=push&events[]=release&events[]=create&events[]=sub_issues&events[]=issue_dependencies). The webhook address is a placeholder.
2. Generate a private key, and keep it outside the repository.
3. Install the App on every repository. Atalaya only imports the ones the owner activates.
4. Set `APP_ID` to the App ID and `APP_KEY_FILE` to the path of the key, and run `node spikes/github-app/check.mjs`. It creates one test issue in `atalaya` and closes it.
5. Turn the webhook off (**General > Webhook > Active**) until phase 1 has a real address: GitHub sends the webhooks of every installed repository, private ones too, to the placeholder.

## Result

Checked on 2027-01-01 with the App `atalaya-board`. No decision changes:

1. **Yes.** The installation token reads the statuses and sets them by name. Setting `Done` also closes the issue ([ADR-0001](../../docs/decisions/0001-github-native-issue-statuses.md)).
2. **Yes.** Every change came back, with `atalaya-board[bot]` as the sender and its type as `Bot`. The status has its `id` ([ADR-0002](../../docs/decisions/0002-events-are-observed-facts.md)).
3. **Yes.** The author is `atalaya-board[bot]`, and `performed_via_github_app` names the App ([ADR-0004](../../docs/decisions/0004-people-and-ais-write-with-different-identities.md)).

What phase 1 has to handle:

- One action can send two webhooks, in any order: creating an issue sends `opened` and `status_changed`, and setting `Done` sends `closed` and `status_changed`.
- The ids of the deliveries are longer than a JavaScript number can hold, so `JSON.parse` rounds them and GitHub answers 404.
