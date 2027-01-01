// A local GitHub with one installation and the OAuth of the App, so the tests
// need no real one.
import { createHash, createPublicKey, randomUUID } from "node:crypto";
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

// The ones of the App. A test that changes them later is not known by GitHub.
const CLIENT_ID = process.env["AUTH_CLIENT_ID"]!;
const CLIENT_SECRET = process.env["AUTH_CLIENT_SECRET"]!;

interface IAuthorization {
  accountId: number;
  redirectUri: string;
  challenge: string;
}

const read = async (request: IncomingMessage) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  return new URLSearchParams(body);
};

export async function startFakeGithub() {
  // The public half of the key that `setup-env.ts` gives to the app.
  const publicKey = createPublicKey(
    Buffer.from(process.env["GITHUB_APP_PRIVATE_KEY"]!, "base64").toString(),
  );
  const tokens = new Set<string>();
  const codes = new Map<string, IAuthorization>();
  /** The account of each user token. */
  const users = new Map<string, number>();

  const github = {
    url: "",
    installed: true,
    suspended: false,
    /** It answers 500 to everything. */
    down: false,
    /** It takes the requests and never answers. */
    hangs: false,
    /** The paths that were asked for. */
    requests: [] as string[],
    /** The user tokens that it gave. */
    userTokens: [] as string[],
    repositories: [] as IFakeRepository[],

    /** What the user does at GitHub: gives the code of a sign in. */
    authorize(
      url: string,
      accountId = Number(process.env["AUTH_OWNER_ID"]),
    ): string {
      const query = new URL(url).searchParams;
      const code = randomUUID();
      codes.set(code, {
        accountId,
        redirectUri: query.get("redirect_uri")!,
        challenge: query.get("code_challenge")!,
      });
      return code;
    },
  };

  // It answers 200 also to what it rejects.
  const exchange = (form: URLSearchParams): [number, object] => {
    if (
      form.get("client_id") !== CLIENT_ID ||
      form.get("client_secret") !== CLIENT_SECRET
    ) {
      return [200, { error: "incorrect_client_credentials" }];
    }
    const code = form.get("code") ?? "";
    const authorization = codes.get(code);
    codes.delete(code);
    const challenge = createHash("sha256")
      .update(form.get("code_verifier") ?? "")
      .digest("base64url");
    if (
      authorization?.challenge !== challenge ||
      form.get("redirect_uri") !== authorization.redirectUri
    ) {
      return [200, { error: "bad_verification_code" }];
    }
    const token = `ghu_${randomUUID()}`;
    users.set(token, authorization.accountId);
    github.userTokens.push(token);
    return [200, { access_token: token, token_type: "bearer" }];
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

  const answer = async (
    request: IncomingMessage,
  ): Promise<[number, object]> => {
    const { url, method, headers } = request;
    const { pathname, searchParams } = new URL(url!, github.url);
    github.requests.push(pathname);
    const credential = headers.authorization?.replace("Bearer ", "") ?? "";
    // As GitHub, which asks for one.
    if (!headers["user-agent"]) return [403, {}];
    if (github.down) return [500, {}];
    if (method === "POST" && pathname === "/login/oauth/access_token") {
      return exchange(await read(request));
    }
    if (method === "GET" && pathname === "/user") {
      const id = users.get(credential);
      return id ? [200, { id, login: `user-${id}` }] : [401, {}];
    }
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
    if (github.hangs) return;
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
    process.env["GITHUB_URL"] = github.url;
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
