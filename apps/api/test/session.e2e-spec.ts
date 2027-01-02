// The session of the web app. Needs the migrations applied.
import { createHash, randomInt } from "node:crypto";
import type { ILogger } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import { MikroORM } from "@mikro-orm/postgresql";
import type { INestApplication } from "@nestjs/common";
import { decodeJwt } from "jose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { testGithub } from "./fake-github";
import { startApp } from "./start-app";

const ORIGIN = new URL(process.env["AUTH_REDIRECT_URI"]!).origin;
const PATH = "/api/v1/auth";
const DAY = 24 * 60 * 60 * 1000;
// An owner of this file: no other one writes its sessions.
const OWNER = String(randomInt(1e9, 2e9));

type Github = Awaited<ReturnType<typeof testGithub>>;

interface IPost {
  body?: object;
  cookie?: string;
  origin?: string | null;
}

const post = (
  app: INestApplication,
  endpoint: string,
  { body, cookie, origin = ORIGIN }: IPost = {},
) => {
  const test = request(app.getHttpServer()).post(`/v1/auth/${endpoint}`);
  if (origin !== null) test.set("origin", origin);
  if (cookie) test.set("cookie", cookie);
  return body ? test.send(body) : test;
};

const setCookies = (headers: Record<string, unknown>) =>
  (headers["set-cookie"] as string[] | undefined) ?? [];

const cookieOf = (headers: Record<string, unknown>, name: string) =>
  setCookies(headers).find((cookie) => cookie.startsWith(`${name}=`));

/** `name=value`, as the browser sends it back. */
const pair = (cookie: string) => cookie.split(";")[0]!;

const valueOf = (cookie: string) =>
  decodeURIComponent(pair(cookie).split("=")[1]!);

/** Without `Expires`, which says the same as `Max-Age`. */
const attributes = (cookie: string) =>
  cookie
    .split("; ")
    .slice(1)
    .filter((attribute) => !attribute.startsWith("Expires="));

const REFRESH_ATTRIBUTES = [
  "Max-Age=2592000",
  `Path=${PATH}`,
  "HttpOnly",
  "SameSite=Strict",
];

/** What a cleared cookie looks like. */
const cleared = (name: string) =>
  expect.stringMatching(
    new RegExp(`^${name}=; Path=${PATH}; Expires=Thu, 01 Jan 1970`),
  );

const hashOf = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/**
 * The open sessions of the owner, as the database has them. Any sign in, also of
 * another file, deletes the expired ones.
 */
const rows = (app: INestApplication) =>
  app
    .get(MikroORM)
    .em.getConnection()
    .execute<{ token_hash: string; expires_at: Date }[]>(
      "select * from session where user_id = ? and expires_at > now() " +
        "order by token_hash",
      [OWNER],
    );

const rowOf = async (app: INestApplication, token: string) =>
  (await rows(app)).find((row) => row.token_hash === hashOf(token));

const expireAt = (app: INestApplication, token: string, date: Date) =>
  app
    .get(MikroORM)
    .em.getConnection()
    .execute("update session set expires_at = ? where token_hash = ?", [
      date,
      hashOf(token),
    ]);

const daysLeft = async (app: INestApplication, token: string) =>
  (new Date((await rowOf(app, token))!.expires_at).getTime() - Date.now()) /
  DAY;

async function start(app: INestApplication) {
  const { body, headers } = await post(app, "authorization").expect(200);
  const url = body.url as string;
  return {
    url,
    state: new URL(url).searchParams.get("state")!,
    cookie: pair(cookieOf(headers, "auth_sign_in")!),
    headers,
  };
}

/** `before` is the session that the browser already has. */
async function signIn(app: INestApplication, github: Github, before?: string) {
  const { url, state, cookie } = await start(app);
  const code = github.authorize(url);
  const response = await post(app, "sign-in", {
    body: { code, state },
    cookie: before ? `${cookie}; ${before}` : cookie,
  }).expect(200);
  const refresh = cookieOf(response.headers, "auth_refresh")!;
  return {
    code,
    response,
    refresh,
    cookie: pair(refresh),
    token: valueOf(refresh),
  };
}

beforeAll(() => {
  vi.stubEnv("AUTH_OWNER_ID", OWNER);
});

describe("Session of the web app (e2e)", () => {
  let app: INestApplication;
  let github: Github;
  const logged: unknown[] = [];
  // What must not be in the logs.
  const unloggable: string[] = [process.env["AUTH_CLIENT_SECRET"]!];

  beforeAll(async () => {
    app = await startApp();
    github = await testGithub();
    const logger = app.get<ILogger>(LOGGER);
    const log = logger.log.bind(logger);
    vi.spyOn(logger, "log").mockImplementation((...entry) => {
      logged.push(entry);
      log(...entry);
    });
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it("sends the user to GitHub, with PKCE and state", async () => {
    const { url, headers } = await start(app);

    const { origin, pathname, searchParams } = new URL(url);
    expect(origin + pathname).toBe(`${github.url}/login/oauth/authorize`);
    expect(Object.fromEntries(searchParams)).toEqual({
      client_id: process.env["AUTH_CLIENT_ID"],
      redirect_uri: process.env["AUTH_REDIRECT_URI"],
      state: expect.stringMatching(/.{20,}/),
      code_challenge: expect.stringMatching(/.{40,}/),
      code_challenge_method: "S256",
      prompt: "select_account",
    });
    expect(headers["cache-control"]).toBe("no-store");
    const cookie = cookieOf(headers, "auth_sign_in")!;
    expect(attributes(cookie)).toEqual(
      expect.arrayContaining([
        "Max-Age=600",
        `Path=${PATH}`,
        "HttpOnly",
        "SameSite=Strict",
      ]),
    );
    expect(attributes(cookie)).not.toContain("Secure");
  });

  it("signs the owner in: an access token, and the refresh token in a cookie only", async () => {
    const { code, response, refresh, token } = await signIn(app, github);
    const { accessToken } = response.body as { accessToken: string };
    unloggable.push(code, token, accessToken, github.userTokens.at(-1)!);

    expect(response.body).toEqual({ accessToken: expect.any(String) });
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(attributes(refresh)).toEqual(REFRESH_ATTRIBUTES);
    expect(cookieOf(response.headers, "auth_sign_in")).toEqual(
      cleared("auth_sign_in"),
    );
    const { exp, iat, sub } = decodeJwt(accessToken);
    expect([sub, exp! - iat!]).toEqual([OWNER, 300]);
    await request(app.getHttpServer())
      .get("/probe")
      .auth(accessToken, { type: "bearer" })
      .expect(200);
  });

  it("stores the hash of the refresh token, never a token", async () => {
    const { token, response } = await signIn(app, github);

    const stored = JSON.stringify(await rows(app));

    await expect(rowOf(app, token)).resolves.toBeDefined();
    expect(stored).not.toContain(token);
    expect(stored).not.toContain(response.body.accessToken);
    expect(stored).not.toContain(github.userTokens.at(-1));
    await expect(daysLeft(app, token)).resolves.toBeCloseTo(30, 2);
  });

  it("refuses another account: 403, no session", async () => {
    const before = await rows(app);
    const { url, state, cookie } = await start(app);

    const response = await post(app, "sign-in", {
      body: { code: github.authorize(url, 1), state },
      cookie,
    }).expect(403);

    expect(response.body).toMatchObject({ code: "ACCOUNT_NOT_ALLOWED" });
    expect(cookieOf(response.headers, "auth_refresh")).toBeUndefined();
    await expect(rows(app)).resolves.toEqual(before);
  });

  it.each([
    ["a state that is not the one it sent", { state: "forged" }, true],
    ["no cookie", {}, false],
    ["a code that GitHub does not know", { code: "unknown" }, true],
  ])("refuses a sign in with %s", async (_name, change, withCookie) => {
    const before = await rows(app);
    const { url, state, cookie } = await start(app);
    const body = { code: github.authorize(url), state, ...change };

    const response = await post(app, "sign-in", {
      body,
      ...(withCookie && { cookie }),
    }).expect(401);

    expect(response.body).toMatchObject({ code: "UNAUTHENTICATED" });
    expect(cookieOf(response.headers, "auth_refresh")).toBeUndefined();
    await expect(rows(app)).resolves.toEqual(before);
  });

  it.each([
    ["the id of the owner as a text", OWNER],
    ["the id of the owner in a list", [OWNER]],
    ["an id that a number cannot hold", Number.MAX_SAFE_INTEGER + 2],
  ])("opens no session when GitHub answers %s", async (_name, id) => {
    const before = await rows(app);
    const { url, state, cookie } = await start(app);

    const response = await post(app, "sign-in", {
      body: { code: github.authorize(url, id as number), state },
      cookie,
    }).expect(503);

    expect(response.body).toMatchObject({ code: "PROVIDER_UNAVAILABLE" });
    expect(setCookies(response.headers)).toEqual([]);
    await expect(rows(app)).resolves.toEqual(before);
  });

  it("refuses a code that was already used", async () => {
    const { url, state, cookie } = await start(app);
    const body = { code: github.authorize(url), state };

    await post(app, "sign-in", { body, cookie }).expect(200);
    await post(app, "sign-in", { body, cookie }).expect(401);
  });

  it("refuses a code of another PKCE challenge", async () => {
    const { url, state, cookie } = await start(app);
    const forged = new URL(url);
    forged.searchParams.set("code_challenge", "another");

    const response = await post(app, "sign-in", {
      body: { code: github.authorize(forged.href), state },
      cookie,
    }).expect(401);

    expect(cookieOf(response.headers, "auth_refresh")).toBeUndefined();
  });

  it("does not ask GitHub for a forged state", async () => {
    const { url, cookie } = await start(app);
    const code = github.authorize(url);
    github.requests.length = 0;

    await post(app, "sign-in", {
      body: { code, state: "forged" },
      cookie,
    }).expect(401);

    expect(github.requests).toEqual([]);
  });

  it("refuses a sign in without a code", async () => {
    const response = await post(app, "sign-in", {
      body: { state: "a" },
    }).expect(400);

    expect(response.body).toMatchObject({ code: "INVALID_REQUEST" });
  });

  it("closes the former session of the browser on a new sign in", async () => {
    const before = await signIn(app, github);

    const next = await signIn(app, github, before.cookie);

    await expect(rowOf(app, before.token)).resolves.toBeUndefined();
    await post(app, "refresh", { cookie: before.cookie }).expect(401);
    await post(app, "refresh", { cookie: next.cookie }).expect(200);
  });

  it("renews the access token, and the 30 days of the session", async () => {
    const { cookie, token } = await signIn(app, github);
    await expireAt(app, token, new Date(Date.now() + DAY));

    const response = await post(app, "refresh", { cookie }).expect(200);

    expect(response.body).toEqual({ accessToken: expect.any(String) });
    expect(response.headers["cache-control"]).toBe("no-store");
    const next = cookieOf(response.headers, "auth_refresh")!;
    expect(pair(next)).toBe(cookie);
    expect(attributes(next)).toEqual(REFRESH_ATTRIBUTES);
    await expect(daysLeft(app, token)).resolves.toBeCloseTo(30, 2);
    unloggable.push(response.body.accessToken);
  });

  it("renews while GitHub is down", async () => {
    const { cookie } = await signIn(app, github);
    github.down = true;
    github.requests.length = 0;

    await post(app, "refresh", { cookie }).expect(200);

    expect(github.requests).toEqual([]);
    github.down = false;
  });

  it.each([
    ["no cookie", undefined],
    ["a refresh token that it does not know", "auth_refresh=unknown"],
  ])("answers 401 and deletes the cookie with %s", async (_name, cookie) => {
    const response = await post(app, "refresh", {
      ...(cookie && { cookie }),
    }).expect(401);

    expect(response.body).toMatchObject({ code: "UNAUTHENTICATED" });
    expect(cookieOf(response.headers, "auth_refresh")).toEqual(
      cleared("auth_refresh"),
    );
  });

  it("answers 401 and deletes the cookie of an expired session", async () => {
    const { cookie, token } = await signIn(app, github);
    await expireAt(app, token, new Date(Date.now() - 1_000));

    const response = await post(app, "refresh", { cookie }).expect(401);

    expect(cookieOf(response.headers, "auth_refresh")).toEqual(
      cleared("auth_refresh"),
    );
  });

  it.each([
    ["is down", "down"],
    ["never answers", "hangs"],
  ] as const)(
    "answers 503 and opens no session when GitHub %s",
    async (_name, fault) => {
      const before = await rows(app);
      const { url, state, cookie } = await start(app);
      const code = github.authorize(url);
      github[fault] = true;

      try {
        const response = await post(app, "sign-in", {
          body: { code, state },
          cookie,
        })
          .timeout(9_000)
          .expect(503);

        expect(response.body).toMatchObject({ code: "PROVIDER_UNAVAILABLE" });
        expect(setCookies(response.headers)).toEqual([]);
        await expect(rows(app)).resolves.toEqual(before);
      } finally {
        github[fault] = false;
      }
    },
    15_000,
  );

  it("signs out: ends the session and deletes the cookie", async () => {
    const { cookie, token } = await signIn(app, github);

    const response = await post(app, "sign-out", { cookie }).expect(204);

    expect(cookieOf(response.headers, "auth_refresh")).toEqual(
      cleared("auth_refresh"),
    );
    await expect(rowOf(app, token)).resolves.toBeUndefined();
    await post(app, "refresh", { cookie }).expect(401);
  });

  it("signs out without a session", async () => {
    const response = await post(app, "sign-out").expect(204);

    expect(cookieOf(response.headers, "auth_refresh")).toEqual(
      cleared("auth_refresh"),
    );
  });

  it.each(["authorization", "sign-in", "refresh", "sign-out"])(
    "refuses %s from another origin, and changes nothing",
    async (endpoint) => {
      const { cookie } = await signIn(app, github);
      const before = await rows(app);
      github.requests.length = 0;

      for (const origin of [null, "https://attacker.example", "null"]) {
        const response = await post(app, endpoint, {
          origin,
          cookie,
          body: { code: "a", state: "b" },
        }).expect(403);

        expect(response.body).toMatchObject({ code: "FORBIDDEN" });
        expect(setCookies(response.headers)).toEqual([]);
      }
      expect(github.requests).toEqual([]);
      await expect(rows(app)).resolves.toEqual(before);
    },
  );

  // Last: it reads what the others logged.
  it("logs no token, code or client secret", () => {
    const logs = JSON.stringify(logged, (_key, value: unknown) =>
      value instanceof Error
        ? { ...value, message: value.message, cause: value.cause }
        : value,
    );

    expect(logged.length).toBeGreaterThan(0);
    expect(unloggable.length).toBeGreaterThan(5);
    for (const value of unloggable) expect(logs).not.toContain(value);
  });
});

describe("Session settings (e2e)", () => {
  it("marks the cookies Secure when the web app is on https", async () => {
    vi.stubEnv("AUTH_REDIRECT_URI", "https://app.example/auth/callback");
    const app = await startApp();

    const { headers } = await post(app, "authorization", {
      origin: "https://app.example",
    }).expect(200);

    expect(attributes(cookieOf(headers, "auth_sign_in")!)).toContain("Secure");
    vi.stubEnv("AUTH_REDIRECT_URI", `${ORIGIN}/auth/callback`);
    await app.close();
  });

  it("ends the sessions of a former owner", async () => {
    const former = await startApp();
    const { cookie } = await signIn(former, await testGithub());
    await former.close();
    vi.stubEnv("AUTH_OWNER_ID", "1");
    const app = await startApp();

    const response = await post(app, "refresh", { cookie }).expect(401);

    expect(cookieOf(response.headers, "auth_refresh")).toEqual(
      cleared("auth_refresh"),
    );
    vi.stubEnv("AUTH_OWNER_ID", OWNER);
    await app.close();
  });

  it("answers 503 and opens no session when GitHub rejects the client", async () => {
    const github = await testGithub();
    vi.stubEnv("AUTH_CLIENT_ID", "unknown-client");
    const app = await startApp();
    const before = await rows(app);
    const { url, state, cookie } = await start(app);

    const response = await post(app, "sign-in", {
      body: { code: github.authorize(url), state },
      cookie,
    }).expect(503);

    expect(response.body).toMatchObject({ code: "PROVIDER_UNAVAILABLE" });
    expect(setCookies(response.headers)).toEqual([]);
    await expect(rows(app)).resolves.toEqual(before);
    vi.stubEnv("AUTH_CLIENT_ID", "atalaya-web");
    await app.close();
  });

  it.each([
    "AUTH_OWNER_ID",
    "AUTH_CLIENT_ID",
    "AUTH_CLIENT_SECRET",
    "AUTH_REDIRECT_URI",
  ])("does not start without %s", async (name) => {
    const value = process.env[name]!;
    vi.stubEnv(name, "");

    await expect(startApp()).rejects.toThrow(`Missing ${name}`);
    vi.stubEnv(name, value);
  });
});
