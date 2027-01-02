// Moves of cards. Needs the migrations of the api and of the worker applied.
// The database is shared: it only reads the rows of the ones that it makes.
import { randomInt, randomUUID } from "node:crypto";
import type { IAuthorizer } from "@jsisques/ddd-kit/transport";
import { AUTHORIZER } from "@jsisques/nestjs-kit/auth";
import { MikroORM } from "@mikro-orm/core";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { testGithub } from "./fake-github";
import { signedIn, startApp } from "./start-app";

const ORIGIN = new URL(process.env["AUTH_REDIRECT_URI"]!).origin;
// An owner of this file: no other one writes its sessions or its token.
const OWNER = String(randomInt(1e9, 2e9));
const run = randomInt(1e9, 2e9);
const repository = `move-app-${run}`;
const inactive = `move-off-${run}`;

interface ITokenRow {
  access_token: string;
  refresh_token: string | null;
  expires_at: Date | null;
}

// Every test signs in.
vi.hoisted(() => (process.env["RATE_LIMIT"] = "10000"));

beforeAll(() => {
  vi.stubEnv("AUTH_OWNER_ID", OWNER);
});

describe("Moves of the board over REST (e2e)", () => {
  let app: INestApplication;
  let github: Awaited<ReturnType<typeof testGithub>>;
  let user: Awaited<ReturnType<typeof signedIn>>;
  let number = 0;

  const execute = <T = unknown>(sql: string, values: unknown[] = []) =>
    app.get(MikroORM).em.getConnection().execute<T>(sql, values);

  const idOf = (repo: string, n: number) => `https/${repo}/${n}`;

  /** An open issue, by default in Backlog with the status Todo. */
  async function issue(
    row: { repo?: string; statusId?: string; closedAt?: Date } = {},
  ) {
    number += 1;
    const repo = row.repo ?? repository;
    const id = idOf(repo, number);
    await execute(
      `insert into issue (id, repository_id, number, title, url, opened_at, closed_at,
         status_id, status_name, labels, assignees, blocked_by, pull_requests,
         referenced_by)
       values (?, ?, ?, ?, ?, now(), ?, ?, ?, '{}', '{}', '{}', '{}', '{}')`,
      [
        id,
        repo,
        number,
        id,
        `https://github.example/acme/${repo}/issues/${number}`,
        row.closedAt ?? null,
        row.statusId ?? "3",
        "Todo",
      ],
    );
    return { id, path: `/repos/acme/${repo}/issues/${number}` };
  }

  async function card(id: string) {
    const { body } = await user.get("/v1/board").expect(200);
    return (body.items as Record<string, unknown>[]).find(
      (item) => item["id"] === id,
    );
  }

  const move = (id: string, column: string) =>
    user.post("/v1/board/moves").send({ id, column });

  const tokenRow = async () =>
    (
      await execute<ITokenRow[]>(
        "select * from github_token where user_id = ?",
        [OWNER],
      )
    )[0];

  const expire = (milliseconds = -1_000) =>
    execute("update github_token set expires_at = ? where user_id = ?", [
      new Date(Date.now() + milliseconds),
      OWNER,
    ]);

  /** Signs in as the web app does, and gives the session cookie. */
  async function signIn(accountId?: number, status = 200) {
    const post = (endpoint: string) =>
      request(app.getHttpServer())
        .post(`/v1/auth/${endpoint}`)
        .set("origin", ORIGIN);
    const started = await post("authorization").expect(200);
    const url = started.body.url as string;
    const response = await post("sign-in")
      .set("cookie", String(started.headers["set-cookie"]).split(";")[0]!)
      .send({
        code: github.authorize(url, accountId),
        state: new URL(url).searchParams.get("state"),
      })
      .expect(status);
    return String(response.headers["set-cookie"]).match(
      /auth_refresh=[^;,]+/,
    )?.[0];
  }

  const signOut = (cookie: string) =>
    request(app.getHttpServer())
      .post("/v1/auth/sign-out")
      .set("origin", ORIGIN)
      .set("cookie", cookie)
      .expect(204);

  beforeAll(async () => {
    app = await startApp();
    github = await testGithub();
    user = await signedIn(app);
    for (const [repo, active] of [
      [repository, true],
      [inactive, false],
    ] as const) {
      await execute(
        `insert into tracked_repository (id, external_id, active, created_at, version)
         values (?, ?, ?, now(), 1)`,
        [randomUUID(), repo, active],
      );
    }
  });

  beforeEach(async () => {
    github.down = false;
    github.patchStatus = null;
    github.ignoresStatus = false;
    github.tokenLifetime = 28_800;
    await signIn();
    github.patches.length = 0;
    github.requests.length = 0;
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it("writes the status with the token of the owner, and shows it", async () => {
    const { id, path } = await issue();
    const token = github.userTokens.at(-1)!;

    await move(id, "in-progress").expect(204);

    expect(github.patches).toEqual([
      { path, body: { status: "In progress" }, token },
    ]);
    await expect(card(id)).resolves.toMatchObject({
      column: "in-progress",
      status: "In progress",
    });
  });

  it("closes an issue moved to Done, and reopens one moved out", async () => {
    const { id } = await issue();

    await move(id, "done").expect(204);
    await expect(card(id)).resolves.toMatchObject({
      column: "done",
      status: "Done",
      closeReason: "completed",
    });
    await move(id, "in-review").expect(204);

    await expect(card(id)).resolves.toMatchObject({
      column: "in-review",
      status: "In review",
      closeReason: null,
    });
  });

  it("keeps the values of the worker across two moves", async () => {
    const { id } = await issue();

    await move(id, "in-progress").expect(204);
    await move(id, "done").expect(204);

    await expect(card(id)).resolves.toMatchObject({ column: "done" });
  });

  it("shows what the worker reads later instead of the move", async () => {
    const { id } = await issue();
    await move(id, "in-progress").expect(204);

    await execute("update issue set status_id = '8' where id = ?", [id]);

    await expect(card(id)).resolves.toMatchObject({ column: "in-review" });
  });

  it("forgets a move after 2 hours", async () => {
    const { id } = await issue();
    await move(id, "in-progress").expect(204);
    const age = (minutes: number) =>
      execute("update issue_move set moved_at = ? where issue_id = ?", [
        new Date(Date.now() - minutes * 60_000),
        id,
      ]);

    await age(119);
    await expect(card(id)).resolves.toMatchObject({ column: "in-progress" });
    await age(121);
    await expect(card(id)).resolves.toMatchObject({
      column: "backlog",
      status: "Todo",
    });
  });

  it("does not call GitHub for a card that is already in the column", async () => {
    const { id } = await issue();

    await move(id, "backlog").expect(204);

    expect(github.requests).toEqual([]);
    await expect(card(id)).resolves.toMatchObject({ status: "Todo" });
  });

  it("answers 404 to what is not an issue of the board, with no call", async () => {
    const off = await issue({ repo: inactive });
    const old = await issue({
      closedAt: new Date(Date.now() - 15 * 86_400_000),
    });
    const pull = `pull-${run}`;
    await execute(
      `insert into pull_request (id, repository_id, number, title, url, opened_at, draft,
         base_branch, head_branch, labels, assignees, referenced_by)
       values (?, ?, 1000, 'sample', ?, now(), false, 'main', 'feat', '{}', '{}', '{}')`,
      [pull, repository, `https://github.example/acme/${repository}/pull/1000`],
    );

    for (const id of [off.id, old.id, pull, "unknown"]) {
      const response = await move(id, "in-progress").expect(404);
      expect(response.body).toMatchObject({ code: "BOARD_ITEM_NOT_FOUND" });
    }
    expect(github.requests).toEqual([]);
  });

  it.each([
    ["rejects it", 422, "GITHUB_MOVE_REJECTED", 422],
    ["refuses it", 403, "GITHUB_MOVE_REJECTED", 422],
    ["does not find it", 404, "GITHUB_MOVE_REJECTED", 422],
    ["refuses the token", 401, "GITHUB_SIGN_IN_REQUIRED", 403],
    ["limits the requests", 429, "GITHUB_MOVE_FAILED", 503],
    ["fails", 502, "GITHUB_MOVE_FAILED", 503],
  ])(
    "leaves the board as it was when GitHub %s",
    async (_name, answer, code, status) => {
      const { id } = await issue();
      const before = await card(id);
      github.patchStatus = answer;

      const response = await move(id, "done").expect(status);

      expect(response.body).toMatchObject({ code });
      await expect(card(id)).resolves.toEqual(before);
    },
  );

  it("rejects a move that GitHub ignores", async () => {
    const { id } = await issue();
    const before = await card(id);
    github.ignoresStatus = true;

    const response = await move(id, "done").expect(422);

    expect(response.body).toMatchObject({ code: "GITHUB_MOVE_REJECTED" });
    await expect(card(id)).resolves.toEqual(before);
  });

  it("keeps the tokens encrypted", async () => {
    const row = (await tokenRow())!;
    const stored = JSON.stringify(row);

    expect(row.access_token).toBeTruthy();
    expect(row.refresh_token).toBeTruthy();
    expect(stored).not.toContain(github.userTokens.at(-1));
    expect(stored).not.toContain(github.refreshTokens.at(-1));
  });

  it("refreshes a token that is about to end, and stores the new one", async () => {
    const { id } = await issue();
    await expire(30_000);
    const before = (await tokenRow())!;
    const old = github.userTokens.at(-1);

    await move(id, "in-progress").expect(204);

    expect(github.patches[0]!.token).not.toBe(old);
    expect(github.patches[0]!.token).toBe(github.userTokens.at(-1));
    const after = (await tokenRow())!;
    expect(after.refresh_token).not.toBe(before.refresh_token);
    expect(new Date(after.expires_at!).getTime()).toBeGreaterThan(
      Date.now() + 28_000_000,
    );
  });

  it("refreshes once for two moves at the same time", async () => {
    const [a, b] = [await issue(), await issue()];
    await expire();
    github.requests.length = 0;

    await Promise.all([
      move(a.id, "done").expect(204),
      move(b.id, "in-review").expect(204),
    ]);

    expect(
      github.requests.filter((path) => path === "/login/oauth/access_token"),
    ).toHaveLength(1);
  });

  it("keeps the rotated token when the move fails after the refresh", async () => {
    const { id } = await issue();
    await expire();
    github.patchStatus = 422;

    await move(id, "done").expect(422);
    const refreshed = github.userTokens.at(-1);
    github.patchStatus = null;
    github.requests.length = 0;
    await move(id, "done").expect(204);

    expect(github.patches.at(-1)!.token).toBe(refreshed);
    expect(github.requests).not.toContain("/login/oauth/access_token");
  });

  it.each([
    ["there is none", "delete from github_token where user_id = ?"],
    [
      "it cannot be decrypted",
      "update github_token set access_token = 'garbage' where user_id = ?",
    ],
    [
      "it ended with no refresh token",
      "update github_token set refresh_token = null, expires_at = now() where user_id = ?",
    ],
  ])("asks to sign in again when %s", async (_name, sql) => {
    const { id } = await issue();
    await execute(sql, [OWNER]);

    const response = await move(id, "done").expect(403);

    expect(response.body).toMatchObject({ code: "GITHUB_SIGN_IN_REQUIRED" });
    expect(github.patches).toEqual([]);
  });

  it("asks to sign in again when GitHub refuses the refresh token", async () => {
    const { id } = await issue();
    await expire();
    const row = (await tokenRow())!;
    await move(id, "in-progress").expect(204);
    // The refresh token that was used, which GitHub no longer takes.
    await execute(
      "update github_token set refresh_token = ?, expires_at = now() where user_id = ?",
      [row.refresh_token, OWNER],
    );
    github.patches.length = 0;

    const response = await move(id, "done").expect(403);

    expect(response.body).toMatchObject({ code: "GITHUB_SIGN_IN_REQUIRED" });
    expect(github.patches).toEqual([]);
    await expect(card(id)).resolves.toMatchObject({ column: "in-progress" });
  });

  it("uses a token that does not expire", async () => {
    github.tokenLifetime = null;
    await signIn();
    const { id } = await issue();

    await move(id, "done").expect(204);

    await expect(tokenRow()).resolves.toMatchObject({
      refresh_token: null,
      expires_at: null,
    });
    expect(github.patches[0]!.token).toBe(github.userTokens.at(-1));
  });

  it("keeps no token of an account that is not the owner", async () => {
    const before = await tokenRow();

    await signIn(1, 403);

    await expect(tokenRow()).resolves.toEqual(before);
  });

  it("deletes the token when the last session is signed out", async () => {
    await execute("delete from session where user_id = ?", [OWNER]);
    const first = (await signIn())!;
    const second = (await signIn())!;

    await signOut(first);
    await expect(tokenRow()).resolves.toBeDefined();
    await signOut(second);

    await expect(tokenRow()).resolves.toBeUndefined();
  });

  it.each([
    [{ id: "a", column: "todo" }],
    [{ column: "done" }],
    [{ id: "", column: "done" }],
  ])("answers 400 to %j", async (body) => {
    const response = await user.post("/v1/board/moves").send(body).expect(400);

    expect(response.body).toMatchObject({ code: "INVALID_REQUEST" });
    expect(github.requests).toEqual([]);
  });

  it("asks for the permission", async () => {
    const { id } = await issue();
    const can = vi
      .spyOn(app.get<IAuthorizer>(AUTHORIZER), "can")
      .mockImplementation(
        async (_userId, _tenantId, permission) => permission === "board.read",
      );

    await move(id, "done").expect(403);

    expect(github.requests).toEqual([]);
    can.mockImplementation(
      async (_userId, _tenantId, permission) => permission === "board.write",
    );
    await move(id, "done").expect(204);
    can.mockRestore();
  });
});
