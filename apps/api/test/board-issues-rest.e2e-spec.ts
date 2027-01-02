// Issues made and changed from the board. Needs the migrations of the api and of
// the worker applied. The database is shared: it only reads the rows that it
// makes.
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
import { BOARD_ISSUE_WRITE_REPOSITORY_TOKEN } from "../src/contexts/board/domain/repositories/board-issue-write/board-issue-write.repository";
import { fakeRepository, testGithub } from "./fake-github";
import { signedIn, startApp } from "./start-app";

const ORIGIN = new URL(process.env["AUTH_REDIRECT_URI"]!).origin;
// An owner of this file: no other one writes its sessions or its token.
const OWNER = String(randomInt(1e9, 2e9));
const run = randomInt(1e9, 2e9);
const repositoryId = String(run);
const inactiveId = String(run + 1);
const repository = `issue-app-${run}`;
const inactive = `issue-off-${run}`;
const SECRET = "a text that only the user typed";

// Every test signs in.
vi.hoisted(() => (process.env["RATE_LIMIT"] = "10000"));

beforeAll(() => {
  vi.stubEnv("AUTH_OWNER_ID", OWNER);
});

describe("Issues of the board over REST (e2e)", () => {
  let app: INestApplication;
  let github: Awaited<ReturnType<typeof testGithub>>;
  let user: Awaited<ReturnType<typeof signedIn>>;
  let number = 1000;

  const execute = <T = unknown>(sql: string, values: unknown[] = []) =>
    app.get(MikroORM).em.getConnection().execute<T>(sql, values);

  /** An open issue that the worker read. */
  async function issue(
    row: { id?: string; number?: number; title?: string; closedAt?: Date } = {},
  ) {
    const n = row.number ?? (number += 1);
    const id = row.id ?? `${repositoryId}/issue/${n}`;
    await execute(
      `insert into issue (id, repository_id, number, title, url, opened_at, closed_at,
         status_id, status_name, labels, assignees, blocked_by, pull_requests,
         referenced_by)
       values (?, ?, ?, ?, ?, now(), ?, '3', 'Todo', '{}', '{}', '{}', '{}', '{}')`,
      [
        id,
        repositoryId,
        n,
        row.title ?? "read by the worker",
        `https://github.example/acme/${repository}/issues/${n}`,
        row.closedAt ?? null,
      ],
    );
    return { id, path: `/repos/acme/${repository}/issues/${n}` };
  }

  async function card(id: string) {
    const { body } = await user.get("/v1/board").expect(200);
    return (body.items as Record<string, unknown>[]).find(
      (item) => item["id"] === id,
    );
  }

  /** The cards of the repository of this file: the board has the ones of all. */
  async function cards() {
    const { body } = await user.get("/v1/board").expect(200);
    return (body.items as { project: string }[]).filter(
      ({ project }) => project === repository,
    );
  }

  const create = (fields: Record<string, unknown> = {}) =>
    user.post("/v1/board/issues").send({
      repositoryId,
      type: "feature",
      title: "a new one",
      description: "what it needs",
      ...fields,
    });
  const edit = (body: object) => user.patch("/v1/board/issues").send(body);
  const comment = (body: object) => user.post("/v1/board/comments").send(body);
  const detail = (id: string) =>
    user.get("/v1/board/issues/detail").query({ id });

  async function signIn() {
    const post = (endpoint: string) =>
      request(app.getHttpServer())
        .post(`/v1/auth/${endpoint}`)
        .set("origin", ORIGIN);
    const started = await post("authorization").expect(200);
    const url = started.body.url as string;
    await post("sign-in")
      .set("cookie", String(started.headers["set-cookie"]).split(";")[0]!)
      .send({
        code: github.authorize(url),
        state: new URL(url).searchParams.get("state"),
      })
      .expect(200);
  }

  beforeAll(async () => {
    app = await startApp();
    github = await testGithub();
    user = await signedIn(app);
    github.issueNumber = randomInt(1e4, 1e8);
    github.repositories = [
      fakeRepository(run, repository, null),
      fakeRepository(run + 1, inactive, null),
    ];
    for (const [externalId, active] of [
      [repositoryId, true],
      [inactiveId, false],
    ] as const) {
      await execute(
        `insert into tracked_repository (id, external_id, active, created_at, version)
         values (?, ?, ?, now(), 1)`,
        [randomUUID(), externalId, active],
      );
    }
  });

  beforeEach(async () => {
    github.down = false;
    github.patchStatus = null;
    github.postStatus = null;
    await signIn();
    github.patches.length = 0;
    github.posts.length = 0;
    github.queries.length = 0;
    github.requests.length = 0;
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it.each([
    ["feature", "enhancement"],
    ["bug", "bug"],
  ])(
    "creates a %s as the owner, and shows its card before the worker reads it",
    async (type, label) => {
      const token = github.userTokens.at(-1)!;

      const response = await create({
        type,
        title: "  with spaces around  ",
        description: "  as typed\n",
      }).expect(201);

      const n = github.issueNumber;
      const id = `${repositoryId}/issue/${n}`;
      expect(response.body).toEqual({ id, project: repository, number: n });
      expect(github.posts).toEqual([
        {
          path: `/repos/acme/${repository}/issues`,
          body: {
            title: "with spaces around",
            body: "  as typed\n",
            labels: [label],
          },
          token,
        },
      ]);
      await expect(card(id)).resolves.toMatchObject({
        type: "issue",
        project: repository,
        number: n,
        title: "with spaces around",
        url: `https://github.example/acme/${repository}/issues/${n}`,
        column: "backlog",
        status: "Todo",
      });
    },
  );

  it("takes a description of 65536 characters", async () => {
    const description = "€".repeat(65_536);

    await create({ description }).expect(201);

    expect(github.posts[0]!.body).toMatchObject({ body: description });
  });

  it("moves, edits, comments and opens a created card", async () => {
    const { body } = await create().expect(201);
    const id = body.id as string;
    const path = `/repos/acme/${repository}/issues/${body.number}`;

    await user
      .post("/v1/board/moves")
      .send({ id, column: "in-progress" })
      .expect(204);
    await edit({ id, title: "renamed" }).expect(204);
    await edit({ id, title: "renamed again" }).expect(204);
    await comment({ id, body: "a note" }).expect(204);

    await expect(card(id)).resolves.toMatchObject({
      column: "in-progress",
      title: "renamed again",
    });
    expect(github.patches.map((patch) => patch.path)).toEqual([
      path,
      path,
      path,
    ]);
    expect(github.posts.at(-1)!.path).toBe(`${path}/comments`);
  });

  it("shows the row of the worker once it has one, and for 2 hours at most", async () => {
    const first = (await create().expect(201)).body as {
      id: string;
      number: number;
    };
    const age = (minutes: number) =>
      execute("update issue_creation set created_at = ? where issue_id = ?", [
        new Date(Date.now() - minutes * 60_000),
        first.id,
      ]);

    await age(119);
    await expect(card(first.id)).resolves.toBeDefined();
    await age(121);
    await expect(card(first.id)).resolves.toBeUndefined();
    await age(0);
    await issue({ id: first.id, number: first.number });

    const { body } = await user.get("/v1/board").expect(200);
    const cards = (body.items as { id: string; title: string }[]).filter(
      ({ id }) => id === first.id,
    );
    expect(cards).toMatchObject([{ title: "read by the worker" }]);
  });

  it("keeps a rename across two edits until the worker reads it, for 2 hours", async () => {
    const { id, path } = await issue();
    const token = github.userTokens.at(-1)!;

    await edit({ id, title: " first " }).expect(204);
    await edit({ id, title: "second" }).expect(204);

    expect(github.patches).toEqual([
      { path, body: { title: "first" }, token },
      { path, body: { title: "second" }, token },
    ]);
    await expect(card(id)).resolves.toMatchObject({ title: "second" });
    const age = (minutes: number) =>
      execute("update issue_rename set renamed_at = ? where issue_id = ?", [
        new Date(Date.now() - minutes * 60_000),
        id,
      ]);
    await age(121);
    await expect(card(id)).resolves.toMatchObject({
      title: "read by the worker",
    });
    await age(119);
    await expect(card(id)).resolves.toMatchObject({ title: "second" });
    await execute("update issue set title = 'newer' where id = ?", [id]);
    await expect(card(id)).resolves.toMatchObject({ title: "newer" });
  });

  it("sends only the description, which can be emptied, and stores none", async () => {
    const { id, path } = await issue();

    await edit({ id, description: "" }).expect(204);

    expect(github.patches).toMatchObject([{ path, body: { body: "" } }]);
    expect(github.patches[0]!.body).toEqual({ body: "" });
    await expect(
      execute("select * from issue_rename where issue_id = ?", [id]),
    ).resolves.toEqual([]);
  });

  it("comments as the owner, with the text as typed", async () => {
    const { id, path } = await issue();
    const token = github.userTokens.at(-1)!;

    await comment({ id, body: "  a note\n" }).expect(204);

    expect(github.posts).toEqual([
      { path: `${path}/comments`, body: { body: "  a note\n" }, token },
    ]);
  });

  it("reads the detail from GitHub with one query", async () => {
    const { id } = await issue();
    github.queryAnswer = {
      data: {
        repository: {
          issue: {
            title: "the title",
            body: "",
            author: null,
            comments: {
              totalCount: 101,
              nodes: [
                {
                  id: "IC_1",
                  body: "a note",
                  createdAt: "2026-01-02T03:04:05Z",
                  author: { login: "someone" },
                },
              ],
            },
          },
        },
      },
    };

    const { body } = await detail(id).expect(200);

    expect(body).toEqual({
      id,
      title: "the title",
      description: "",
      author: null,
      comments: [
        {
          id: "IC_1",
          author: "someone",
          body: "a note",
          createdAt: "2026-01-02T03:04:05.000Z",
        },
      ],
      commentCount: 101,
    });
    expect(github.queries).toEqual([
      { owner: "acme", repo: repository, number },
    ]);
    expect(github.requests).toEqual(["/graphql"]);
  });

  it.each([
    ["GraphQL errors", { errors: [{ message: "no" }] }],
    ["a null issue", { data: { repository: { issue: null } } }],
  ])("answers 422 to a detail with %s", async (_, answer) => {
    const { id } = await issue();
    github.queryAnswer = answer;

    const response = await detail(id).expect(422);

    expect(response.body).toMatchObject({ code: "GITHUB_ISSUE_REJECTED" });
  });

  it("answers 404 to what is not an issue of the board, with no call", async () => {
    const old = await issue({
      closedAt: new Date(Date.now() - 15 * 86_400_000),
    });

    for (const id of [old.id, `${inactiveId}/issue/1`, "unknown"]) {
      for (const response of [
        await detail(id),
        await edit({ id, title: "a" }),
        await comment({ id, body: "a" }),
      ]) {
        expect(response.status).toBe(404);
        expect(response.body).toMatchObject({ code: "BOARD_ITEM_NOT_FOUND" });
      }
    }
    expect(github.requests).toEqual([]);
  });

  it.each([[inactiveId], ["1"]])(
    "makes no issue in the repository %s, which is not an active one",
    async (id) => {
      const response = await create({ repositoryId: id }).expect(404);

      expect(response.body).toMatchObject({
        code: "BOARD_REPOSITORY_NOT_FOUND",
      });
      expect(github.posts).toEqual([]);
    },
  );

  it.each([
    ["rejects it", 422, "GITHUB_ISSUE_REJECTED", 422, 422],
    ["refuses the token", 401, "GITHUB_SIGN_IN_REQUIRED", 403, 403],
    ["limits the requests", 429, "GITHUB_ISSUE_FAILED", 503, 503],
    ["fails", 502, "GITHUB_ISSUE_UNCONFIRMED", 503, 503],
  ])(
    "leaves the board as it was when GitHub %s",
    async (_name, answer, code, status, commentStatus) => {
      const { id } = await issue();
      const before = await cards();
      github.postStatus = answer;
      github.patchStatus = answer;

      const created = await create({ title: SECRET }).expect(status);
      const commented = await comment({ id, body: SECRET }).expect(
        commentStatus,
      );
      // An edit can be sent again: it is never unconfirmed.
      const edited = await edit({ id, title: SECRET }).expect(status);

      expect(created.body).toMatchObject({ code });
      expect(commented.body).toMatchObject({ code });
      expect(edited.body).toMatchObject({
        code:
          code === "GITHUB_ISSUE_UNCONFIRMED" ? "GITHUB_ISSUE_FAILED" : code,
      });
      for (const { body } of [created, commented, edited]) {
        expect(JSON.stringify(body)).not.toContain(SECRET);
      }
      expect(github.posts).toHaveLength(2);
      await expect(cards()).resolves.toEqual(before);
    },
  );

  it("does not confirm an issue that it could not store", async () => {
    const save = vi
      .spyOn(
        app.get(BOARD_ISSUE_WRITE_REPOSITORY_TOKEN, { strict: false }),
        "saveCreation",
      )
      .mockRejectedValue(new Error(SECRET));

    const response = await create().expect(503);

    expect(response.body).toMatchObject({ code: "GITHUB_ISSUE_UNCONFIRMED" });
    expect(github.posts).toHaveLength(1);
    save.mockRestore();
  });

  it("asks to sign in again when there is no token", async () => {
    const { id } = await issue();
    await execute("delete from github_token where user_id = ?", [OWNER]);

    for (const response of [
      await create(),
      await edit({ id, title: "a" }),
      await comment({ id, body: "a" }),
      await detail(id),
    ]) {
      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({ code: "GITHUB_SIGN_IN_REQUIRED" });
    }
    expect(github.posts).toEqual([]);
    expect(github.patches).toEqual([]);
  });

  it.each([
    [{ title: "   " }],
    [{ title: "a".repeat(257) }],
    [{ description: "a".repeat(65_537) }],
    [{ description: undefined }],
    [{ type: "task" }],
    [{ repositoryId: "" }],
  ])("answers 400 to the new issue with %o", async (fields) => {
    const response = await create(fields).expect(400);

    expect(response.body).toMatchObject({ code: "INVALID_REQUEST" });
    expect(github.requests).toEqual([]);
  });

  it("answers 400 to an edit or a comment that is not valid, with no call", async () => {
    const { id } = await issue();

    for (const response of [
      await edit({ id }),
      await edit({ id, title: " " }),
      await edit({ id: "", title: "a" }),
      await comment({ id, body: " \n " }),
      await comment({ id, body: "a".repeat(65_537) }),
      await detail(" "),
    ]) {
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: "INVALID_REQUEST" });
    }
    expect(github.requests).toEqual([]);
  });

  it.each([
    ["board.write", 200, 403],
    ["board.read", 403, 204],
  ])(
    "reads with board.read and writes with board.write: without %s",
    async (missing, read, write) => {
      const { id } = await issue();
      github.queryAnswer = {
        data: {
          repository: {
            issue: {
              title: "a",
              body: "",
              author: null,
              comments: { totalCount: 0, nodes: [] },
            },
          },
        },
      };
      const can = vi
        .spyOn(app.get<IAuthorizer>(AUTHORIZER), "can")
        .mockImplementation(
          async (_userId, _tenantId, permission) => permission !== missing,
        );

      await detail(id).expect(read);
      await comment({ id, body: "a" }).expect(write);
      await edit({ id, title: "a" }).expect(write);
      await create().expect(write === 204 ? 201 : write);

      can.mockRestore();
    },
  );
});
