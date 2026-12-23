# Phase 0: what can a GitHub App do?

Throwaway code. It answers these questions before the design depends on them:

1. Can an App read and set the native issue statuses?
2. Do its own changes come back as webhooks, and how do they identify the author?
3. Does a comment made by the App say so?

It needs no public URL: GitHub logs every delivery, even failed ones, and the script reads that log.

## Run it

1. Register the App with [this prefilled form](https://github.com/settings/apps/new?name=atalaya-jsisques&url=https%3A%2F%2Fgithub.com%2FJSisques%2Fatalaya&public=false&webhook_active=true&webhook_url=https%3A%2F%2Fexample.com%2Fatalaya&issues=write&pull_requests=read&contents=read&metadata=read&events[]=issues&events[]=issue_comment&events[]=pull_request&events[]=push&events[]=release&events[]=create&events[]=sub_issues&events[]=issue_dependencies). The webhook address is a placeholder.
2. Generate a private key, and keep it outside the repository.
3. Install the App **only on `atalaya`**.
4. Set `APP_ID` to the App ID and `APP_KEY_FILE` to the path of the key, and run `node spikes/github-app/check.mjs`. It creates one test issue in `atalaya` and closes it.
