// A local GitHub with one installation, so the tests need no real one.
import { createPublicKey, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { jwtVerify } from "jose";

export interface IFakeRepository {
  id: number;
  name: string;
  html_url: string;
  private: boolean;
  fork: boolean;
  pushed_at: string | null;
}

const INSTALLATION_ID = 7;

export async function startFakeGithub() {
  // The public half of the key that `setup-env.ts` gives to the app.
  const publicKey = createPublicKey(
    Buffer.from(process.env["GITHUB_APP_PRIVATE_KEY"]!, "base64").toString(),
  );
  const tokens = new Set<string>();

  const github = {
    url: "",
    installed: true,
    suspended: false,
    /** It answers 500 to everything. */
    down: false,
    repositories: [] as IFakeRepository[],
  };

  const isApp = async (credential: string) =>
    jwtVerify(credential, publicKey, {
      algorithms: ["RS256"],
      issuer: process.env["GITHUB_APP_ID"]!,
      maxTokenAge: "10m",
    }).then(
      () => true,
      () => false,
    );

  const answer = async ({
    url,
    method,
    headers,
  }: IncomingMessage): Promise<[number, object]> => {
    const { pathname, searchParams } = new URL(url!, github.url);
    const credential = headers.authorization?.replace("Bearer ", "") ?? "";
    // As GitHub, which asks for one.
    if (!headers["user-agent"]) return [403, {}];
    if (github.down) return [500, {}];
    if (method === "GET" && pathname === "/installation/repositories") {
      if (!tokens.has(credential)) return [401, {}];
      const size = Number(searchParams.get("per_page"));
      const start = (Number(searchParams.get("page")) - 1) * size;
      return [
        200,
        {
          total_count: github.repositories.length,
          repositories: github.repositories.slice(start, start + size),
        },
      ];
    }
    if (!(await isApp(credential))) return [401, {}];
    if (method === "GET" && pathname === "/app/installations") {
      const installation = {
        id: INSTALLATION_ID,
        suspended_at: github.suspended ? new Date().toISOString() : null,
      };
      return [200, github.installed ? [installation] : []];
    }
    if (
      method === "POST" &&
      pathname === `/app/installations/${INSTALLATION_ID}/access_tokens`
    ) {
      const token = `ghs_${randomUUID()}`;
      tokens.add(token);
      return [201, { token }];
    }
    return [404, {}];
  };

  const server = createServer((request, response) => {
    void answer(request).then(([status, body]) => {
      response
        .writeHead(status, { "content-type": "application/json" })
        .end(JSON.stringify(body));
    });
  });
  await once(server.listen(0, "127.0.0.1"), "listening");
  server.unref();
  github.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return github;
}

let shared: ReturnType<typeof startFakeGithub> | undefined;

/**
 * The GitHub of the apps of a spec file. The first call also points the
 * environment to it, so that the app can start.
 */
export function testGithub() {
  shared ??= startFakeGithub().then((github) => {
    process.env["GITHUB_API_URL"] = github.url;
    return github;
  });
  return shared;
}

/** A made up repository of the installation. */
export const fakeRepository = (
  id: number,
  name: string,
  pushedAt: string | null,
): IFakeRepository => ({
  id,
  name,
  html_url: `https://github.example/acme/${name}`,
  private: false,
  fork: false,
  pushed_at: pushedAt,
});
