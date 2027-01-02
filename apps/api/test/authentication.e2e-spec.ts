// Needs the migrations applied.
import type { INestApplication } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { decodeJwt, SignJWT, UnsecuredJWT } from "jose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { accessToken } from "./access-token";
import { testGithub } from "./fake-github";
import { startApp } from "./start-app";

// One app answers all of these calls. `core.module.ts` reads it when it is imported.
vi.hoisted(() => (process.env["RATE_LIMIT"] = "10000"));

/** The only routes that need no session. */
const PUBLIC = [
  "GET /health/live",
  "GET /health/ready",
  "POST /v1/auth/authorization",
  "POST /v1/auth/sign-in",
  "POST /v1/auth/refresh",
  "POST /v1/auth/sign-out",
];

interface ILayer {
  route?: { path: string; methods: Record<string, boolean> };
}

/**
 * Every route that Express serves, as `METHOD /path`, but the catch-all of the
 * middlewares, which answers nothing.
 */
const routesOf = (app: NestExpressApplication) =>
  (app.getHttpAdapter().getInstance().router.stack as ILayer[]).flatMap(
    ({ route }) =>
      route && route.path !== "/{*all}"
        ? Object.keys(route.methods).map(
            (method) =>
              `${method === "_all" ? "POST" : method.toUpperCase()} ${route.path}`,
          )
        : [],
  );

const call = (
  app: INestApplication,
  authorization: string | undefined,
  method: "get" | "post" = "get",
) => {
  const test = request(app.getHttpServer())[method]("/probe");
  if (authorization !== undefined) test.set("authorization", authorization);
  return test;
};

/** A token that the api signs while `name` has another value. */
async function signedWith(name: string, value: string) {
  vi.stubEnv(name, value);
  try {
    return `Bearer ${await accessToken()}`;
  } finally {
    vi.unstubAllEnvs();
  }
}

/** A refresh token, from a whole sign in. */
async function refreshToken(app: INestApplication) {
  const github = await testGithub();
  const origin = new URL(process.env["AUTH_REDIRECT_URI"]!).origin;
  const post = (endpoint: string) =>
    request(app.getHttpServer())
      .post(`/v1/auth/${endpoint}`)
      .set("origin", origin);
  const started = await post("authorization").expect(200);
  const url = started.body.url as string;
  const { headers } = await post("sign-in")
    .set("cookie", String(started.headers["set-cookie"]).split(";")[0]!)
    .send({
      code: github.authorize(url),
      state: new URL(url).searchParams.get("state"),
    })
    .expect(200);
  return /auth_refresh=([^;]+)/.exec(String(headers["set-cookie"]))![1]!;
}

describe("Authentication (e2e)", () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const REFUSED: [string, () => Promise<string | undefined>][] = [
    ["no token", async () => undefined],
    ["a text that is not a token", async () => "Bearer garbage"],
    [
      "an expired token",
      async () => {
        vi.useFakeTimers({
          toFake: ["Date"],
          now: Date.now() - 6 * 60 * 1000,
        });
        try {
          return `Bearer ${await accessToken()}`;
        } finally {
          vi.useRealTimers();
        }
      },
    ],
    [
      "a token with no expiry",
      async () => {
        const spy = vi
          .spyOn(SignJWT.prototype, "setExpirationTime")
          .mockReturnThis();
        const token = await accessToken();
        spy.mockRestore();
        expect(decodeJwt(token)).not.toHaveProperty("exp");
        return `Bearer ${token}`;
      },
    ],
    ["another user", () => signedWith("AUTH_OWNER_ID", "1")],
    ["another secret", () => signedWith("AUTH_CLIENT_SECRET", "another")],
    [
      "a token with `alg: none`",
      async () =>
        `Bearer ${new UnsecuredJWT()
          .setSubject(process.env["AUTH_OWNER_ID"]!)
          .setExpirationTime("5m")
          .encode()}`,
    ],
    [
      "the refresh token as a bearer",
      async () => `Bearer ${await refreshToken(app)}`,
    ],
  ];

  it.each(REFUSED)("answers 401 to %s", async (_name, authorization) => {
    const header = await authorization();

    for (const method of ["get", "post"] as const) {
      const { status, headers } = await call(app, header, method);
      expect(status, method).toBe(401);
      expect(headers["www-authenticate"]).toContain("Bearer");
    }
  });

  it("asks every route but the probes and the session for a token", async () => {
    const routes = routesOf(app);

    // Else a change of Express could leave nothing to check.
    expect(routes).toEqual(
      expect.arrayContaining([
        ...PUBLIC,
        "GET /v1/repositories",
        "PUT /v1/repositories/:id/activation",
        "POST /mcp",
      ]),
    );
    for (const route of routes.filter((route) => !PUBLIC.includes(route))) {
      const [method, path] = route.split(" ") as [string, string];
      const { status } = await request(app.getHttpServer())
        [method.toLowerCase() as "get"](path.replace(/:\w+/g, "1"))
        .set("accept", "application/json, text/event-stream");
      // MCP only serves POST: to the others it says so, and does nothing.
      expect(status, route).toBe(
        path === "/mcp" && method !== "POST" ? 405 : 401,
      );
    }
  });

  it("lets the probes in without a token", async () => {
    await request(app.getHttpServer()).get("/health/live").expect(200);
    await request(app.getHttpServer()).get("/health/ready").expect(200);
  });

  it("lets the owner in, with every permission", async () => {
    const header = `Bearer ${await accessToken()}`;

    const { body } = await call(app, header).expect(200);
    await call(app, header, "post").expect(201);

    expect(body).toEqual({
      userId: process.env["AUTH_OWNER_ID"],
      tenantId: null,
    });
  });

  it("asks GitHub nothing to let the owner in", async () => {
    const github = await testGithub();
    github.down = true;
    github.requests.length = 0;

    await call(app, `Bearer ${await accessToken()}`).expect(200);

    expect(github.requests).toEqual([]);
    github.down = false;
  });
});
