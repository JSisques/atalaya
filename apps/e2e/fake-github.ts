// A local GitHub with one installation and its sign in, so the tests never call
// the real one. It checks no credential: the tests of the API do.
import { createServer } from "node:http";
import { env } from "node:process";
import { URL, URLSearchParams } from "node:url";

// Made up. Each test that activates a repository has its own.
const repositories = ["e2e-toggle", "e2e-spanish", "e2e-board"].map(
  (name, index) => ({
    id: 900_001 + index,
    name,
    html_url: `https://github.example/acme/${name}`,
    private: false,
    fork: false,
    pushed_at: "2020-05-01T12:00:00Z",
  }),
);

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
  } else {
    json(...(answers[route] ?? [404, {}]));
  }
}).listen(Number(env["PORT"]), "127.0.0.1");
