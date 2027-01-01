import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const { APP_ID, APP_KEY_FILE } = process.env;
if (!APP_ID || !APP_KEY_FILE) {
  console.error("Set APP_ID and APP_KEY_FILE. See README.md.");
  process.exit(1);
}
const REPO = "/repos/JSisques/atalaya";

const encode = (value) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({ iat: now - 60, exp: now + 540, iss: APP_ID })}`;
const jwt = `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(readFileSync(APP_KEY_FILE), "base64url")}`;

// The ids of the deliveries do not fit in a number, so those keep their original text.
const keepLongIds = (key, value, { source }) =>
  key === "id" && typeof value === "number" && !Number.isSafeInteger(value)
    ? source
    : value;

async function github(token, method, path, body) {
  const response = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
    },
    body: body && JSON.stringify(body),
  });
  if (!response.ok)
    throw new Error(
      `${method} ${path}: ${response.status} ${await response.text()}`,
    );
  return JSON.parse(await response.text(), keepLongIds);
}

const installation = await github(jwt, "GET", `${REPO}/installation`);
const { token } = await github(
  jwt,
  "POST",
  `/app/installations/${installation.id}/access_tokens`,
);

const { total_count } = await github(
  token,
  "GET",
  "/installation/repositories",
);
console.log(
  `Installed on: ${installation.repository_selection} repositories (${total_count})`,
);

const statuses = await github(token, "GET", `${REPO}/planning-statuses`);
console.log(
  "Statuses:",
  statuses.map(({ id, name }) => `${id} ${name}`).join(", "),
);

const issue = await github(token, "POST", `${REPO}/issues`, {
  title: "Phase 0 spike: test issue",
  body: "Created by spikes/github-app/check.mjs.",
});
console.log(
  `Created #${issue.number}, status: ${issue.status?.name}, author: ${issue.user.login}`,
);

const comment = await github(
  token,
  "POST",
  `${REPO}/issues/${issue.number}/comments`,
  { body: "Test comment." },
);
console.log(
  `Comment by ${comment.user.login}, via app: ${comment.performed_via_github_app?.slug}`,
);

for (const status of ["In progress", "In review", "Done"]) {
  await github(token, "PATCH", `${REPO}/issues/${issue.number}`, { status });
  const updated = await github(token, "GET", `${REPO}/issues/${issue.number}`);
  console.log(
    `Asked for ${status}, got: ${updated.status?.name}, state: ${updated.state}`,
  );
}

console.log("Waiting 15 s for the webhooks...");
await sleep(15_000);
const deliveries = await github(jwt, "GET", "/app/hook/deliveries?per_page=50");
for (const { id, event, action } of deliveries.reverse()) {
  if (event !== "issues" && event !== "issue_comment") continue;
  const { request } = await github(jwt, "GET", `/app/hook/deliveries/${id}`);
  const { payload } = request;
  if (payload.issue?.number !== issue.number) continue;
  const change = payload.status
    ? ` ${payload.changes?.status?.from?.name ?? "none"} -> ${payload.status.id} ${payload.status.name}`
    : "";
  console.log(
    `Webhook ${event}.${action}${change}, sender: ${payload.sender.login} (${payload.sender.type})`,
  );
}
