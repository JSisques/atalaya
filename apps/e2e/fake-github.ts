// A local GitHub with one installation and its sign in, so the tests never call
// the real one. It only checks who moves an issue: the tests of the API check the
// other credentials.
import { createServer } from "node:http";
import { env } from "node:process";
import { URL, URLSearchParams } from "node:url";

// Made up. Each test that activates a repository has its own.
const repositories = [
  "e2e-toggle",
  "e2e-spanish",
  "e2e-board",
  "e2e-move",
  "e2e-issues",
  "e2e-projects",
].map((name, index) => ({
  id: 900_001 + index,
  name,
  html_url: `https://github.example/acme/${name}`,
  private: false,
  fork: false,
  pushed_at: "2020-05-01T12:00:00Z",
}));

// The id of each account that can sign in. The owner is the one of
// `AUTH_OWNER_ID`; a test chooses another with the cookie `github_account`.
const accounts: Record<string, number> = { owner: 1, other: 2 };

const answers: Record<string, [status: number, body: object]> = {
  "GET /app/installations": [200, [{ id: 7, suspended_at: null }]],
  "POST /app/installations/7/access_tokens": [201, { token: "not-a-token" }],
  "GET /installation/repositories": [
    200,
    { total_count: repositories.length, repositories },
  ],
};

// The ids of the statuses that a move can ask for.
const statuses: Record<string, number> = {
  Backlog: 2,
  "In progress": 4,
  "In review": 8,
  Done: 5,
};

interface IIssue {
  title: string;
  body: string;
  labels: string[];
  comments: string[];
  status: string;
}

// The issues of `e2e-issues`, by number. It takes no change to the first one.
const ISSUES = "/repos/acme/e2e-issues/issues";
const issues = new Map<number, IIssue>([
  [
    1,
    {
      title: "A locked issue",
      body: "Nobody can change it.",
      labels: [],
      comments: [],
      status: "Backlog",
    },
  ],
]);

const issueAnswer = (number: number) => {
  const issue = issues.get(number)!;
  const done = issue.status === "Done";
  return {
    number,
    title: issue.title,
    html_url: `https://github.example/acme/e2e-issues/issues/${number}`,
    created_at: new Date().toISOString(),
    closed_at: done ? new Date().toISOString() : null,
    state_reason: done ? "completed" : null,
    status: { id: statuses[issue.status], name: issue.status },
  };
};

/** Creates, edits, moves and comments issues, and gives the detail of one. */
function answerIssues(
  route: string,
  body: Partial<IIssue> & { variables?: { number: number } },
): [status: number, body: object] {
  if (route === "POST /graphql") {
    const number = body.variables!.number;
    const issue = issues.get(number)!;
    // Everything here is written with the token of the owner.
    const author = { login: "the-owner" };
    const nodes = issue.comments.map((text, index) => ({
      id: `comment-${number}-${index}`,
      body: text,
      createdAt: new Date().toISOString(),
      author,
    }));
    const comments = { totalCount: nodes.length, nodes };
    const detail = {
      title: issue.title,
      // The labels are not in the web app: the test reads them here.
      body: `${issue.body}\nLabels: ${issue.labels.join()}`,
      author,
      comments,
    };
    return [200, { data: { repository: { issue: detail } } }];
  }
  if (route === `POST ${ISSUES}`) {
    if (body.title === "A rejected issue") return [422, {}];
    const number = issues.size + 1;
    issues.set(number, {
      title: body.title!,
      body: body.body!,
      labels: body.labels!,
      comments: [],
      status: "Backlog",
    });
    return [201, issueAnswer(number)];
  }
  const number = Number(route.split("/")[5]);
  const issue = issues.get(number);
  if (!issue) return [404, {}];
  if (number === 1) return [403, {}];
  if (route.endsWith("/comments")) {
    issue.comments.push(body.body!);
    return [201, { id: issue.comments.length }];
  }
  Object.assign(issue, body);
  return [200, issueAnswer(number)];
}

createServer(async (request, response) => {
  const { method, headers } = request;
  const url = new URL(request.url!, "http://localhost");
  const route = `${method} ${url.pathname}`;
  const json = (status: number, body: object) =>
    response
      .writeHead(status, { "content-type": "application/json" })
      .end(JSON.stringify(body));

  // The account is the code, and then the token.
  if (route === "GET /login/oauth/authorize") {
    const back = new URL(url.searchParams.get("redirect_uri")!);
    const account = /\bgithub_account=(\w+)/.exec(headers.cookie ?? "")?.[1];
    back.searchParams.set("code", account ?? "owner");
    back.searchParams.set("state", url.searchParams.get("state")!);
    response.writeHead(302, { location: back.href }).end();
  } else if (route === "POST /login/oauth/access_token") {
    let form = "";
    for await (const chunk of request) form += chunk;
    json(200, { access_token: new URLSearchParams(form).get("code") });
  } else if (route === "GET /user") {
    const token = headers.authorization?.replace("Bearer ", "");
    json(200, { id: accounts[token!] });
  } else if (route === "PATCH /repos/acme/e2e-move/issues/1") {
    let body = "";
    for await (const chunk of request) body += chunk;
    const { status: name } = JSON.parse(body) as { status: string };
    const done = name === "Done";
    // The token of the owner, as the sign in above gives it.
    if (headers.authorization !== "Bearer owner") json(403, {});
    else {
      json(200, {
        number: 1,
        state: done ? "closed" : "open",
        state_reason: done ? "completed" : null,
        closed_at: done ? new Date().toISOString() : null,
        status: { id: statuses[name], name },
      });
    }
  } else if (route === "PATCH /repos/acme/e2e-move/issues/2") {
    json(403, { message: "Repository was archived so is read-only." });
  } else if (route === "POST /graphql" || url.pathname.startsWith(ISSUES)) {
    let body = "";
    for await (const chunk of request) body += chunk;
    if (headers.authorization !== "Bearer owner") json(403, {});
    else json(...answerIssues(route, JSON.parse(body)));
  } else {
    json(...(answers[route] ?? [404, {}]));
  }
}).listen(Number(env["PORT"]), "127.0.0.1");
