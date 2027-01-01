// A local GitHub with one installation, so the tests never call the real one.
// It checks no credential: the tests of the API do.
import { createServer } from "node:http";
import { env } from "node:process";

// Made up. Each test that activates a repository has its own.
const repositories = ["e2e-toggle", "e2e-reader", "e2e-spanish"].map(
  (name, index) => ({
    id: 900_001 + index,
    name,
    html_url: `https://github.example/acme/${name}`,
    private: false,
    fork: false,
    pushed_at: "2020-05-01T12:00:00Z",
  }),
);

const answers: Record<string, [status: number, body: object]> = {
  "GET /app/installations": [200, [{ id: 7, suspended_at: null }]],
  "POST /app/installations/7/access_tokens": [201, { token: "not-a-token" }],
  "GET /installation/repositories": [
    200,
    { total_count: repositories.length, repositories },
  ],
};

createServer(({ method, url }, response) => {
  const path = url!.split("?")[0];
  const [status, body] = answers[`${method} ${path}`] ?? [404, {}];
  response
    .writeHead(status, { "content-type": "application/json" })
    .end(JSON.stringify(body));
}).listen(Number(env["PORT"]), "127.0.0.1");
