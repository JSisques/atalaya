// Checks `openapi.json` against the real answers. Needs the migrations applied.
import { randomUUID } from "node:crypto";
import path from "node:path";
import SwaggerParser from "@apidevtools/swagger-parser";
import type { IAuthorizer } from "@jsisques/ddd-kit/transport";
import { AUTHORIZER } from "@jsisques/nestjs-kit/auth";
import { MikroORM } from "@mikro-orm/core";
import type { INestApplication } from "@nestjs/common";
import type { OpenAPIObject } from "@nestjs/swagger";
import { Ajv } from "ajv";
import addFormats from "ajv-formats";
import type { Response, Test } from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fakeRepository, testGithub } from "./fake-github";
import { signedIn, startApp } from "./start-app";

const file = path.resolve(__dirname, "../openapi.json");

/** Rejects also the fields that the document does not have. */
function closeObjects(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(closeObjects);
  if (typeof schema !== "object" || schema === null) return schema;
  const closed = Object.fromEntries(
    Object.entries(schema).map(([key, value]) => [key, closeObjects(value)]),
  );
  return "properties" in schema && typeof schema.properties === "object"
    ? { ...closed, additionalProperties: false }
    : closed;
}

describe("OpenAPI document (e2e)", () => {
  const ajv = new Ajv({ allErrors: true });
  addFormats.default(ajv);
  let app: INestApplication;
  let document: OpenAPIObject;
  let user: Awaited<ReturnType<typeof signedIn>>;
  const http = () => user;

  function expectDocumented(
    response: Response,
    method: "get" | "post" | "put" | "patch" | "delete",
    route: string,
    status: number,
  ): void {
    expect(response.status).toBe(status);
    const documented = document.paths[route]?.[method]?.responses[status];
    const type = response.headers["content-type"]?.split(";")[0] ?? "";
    const schema =
      documented && "content" in documented
        ? documented.content?.[type]?.schema
        : undefined;
    expect(schema, `${method} ${route} ${status} ${type}`).toBeDefined();
    ajv.validate(closeObjects(schema) as object, response.body);
    expect(ajv.errors).toBeNull();
  }

  beforeAll(async () => {
    document = (await SwaggerParser.dereference(file)) as OpenAPIObject;
    app = await startApp();
    user = await signedIn(app);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it("is valid", async () => {
    await expect(SwaggerParser.validate(file)).resolves.toBeDefined();
  });

  it("describes the session and its errors", async () => {
    const github = await testGithub();
    const post = (endpoint: string) =>
      http()
        .post(`/v1/auth/${endpoint}`)
        .set("origin", new URL(process.env["AUTH_REDIRECT_URI"]!).origin);
    const route = (endpoint: string) => `/v1/auth/${endpoint}`;
    const start = async () => {
      const response = await post("authorization");
      const { url } = response.body as { url: string };
      return {
        response,
        url,
        state: new URL(url).searchParams.get("state"),
        cookie: String(response.headers["set-cookie"]).split(";")[0]!,
      };
    };
    const signIn = async (accountId?: number) => {
      const { url, state, cookie } = await start();
      return post("sign-in")
        .set("cookie", cookie)
        .send({ code: github.authorize(url, accountId), state });
    };

    const { response } = await start();
    expectDocumented(response, "post", route("authorization"), 200);
    const signedInWith = await signIn();
    expectDocumented(signedInWith, "post", route("sign-in"), 200);
    const session = String(signedInWith.headers["set-cookie"]).match(
      /auth_refresh=[^;]+/,
    )![0];
    expectDocumented(await post("sign-in"), "post", route("sign-in"), 400);
    expectDocumented(
      await post("sign-in").send({ code: "a", state: "b" }),
      "post",
      route("sign-in"),
      401,
    );
    expectDocumented(await signIn(1), "post", route("sign-in"), 403);
    github.down = true;
    expectDocumented(await signIn(), "post", route("sign-in"), 503);
    github.down = false;
    expectDocumented(await post("refresh"), "post", route("refresh"), 401);
    expectDocumented(
      await http().post("/v1/auth/refresh"),
      "post",
      route("refresh"),
      403,
    );
    expectDocumented(
      await post("refresh").set("cookie", session),
      "post",
      route("refresh"),
      200,
    );
    expect(document.paths[route("sign-out")]?.post?.responses).toHaveProperty(
      "204",
    );
    await post("sign-out").set("cookie", session).expect(204);
  });

  it("describes the repositories and their errors", async () => {
    const github = await testGithub();
    const id = Math.floor(Math.random() * 1e12) + 1;
    github.repositories = [
      fakeRepository(id, "sample-app", "2026-01-02T03:04:05Z"),
      fakeRepository(id + 1, "sample-docs", null),
    ];
    const list = "/v1/repositories";
    const activation = "/v1/repositories/{id}/activation";
    const url = (repository: number | string) =>
      `/v1/repositories/${repository}/activation`;
    // The owner has every permission, so the authorizer is made to refuse.
    const authorizer = app.get<IAuthorizer>(AUTHORIZER);
    const refused = async (request: () => Test) => {
      const can = vi.spyOn(authorizer, "can").mockResolvedValue(false);
      const response = await request();
      can.mockRestore();
      return response;
    };

    expectDocumented(await http().get(list), "get", list, 200);
    expectDocumented(await refused(() => http().get(list)), "get", list, 403);
    for (const method of ["put", "delete"] as const) {
      await http()[method](url(id)).expect(204);
      expect(document.paths[activation]?.[method]?.responses).toHaveProperty(
        "204",
      );
      expectDocumented(
        await http()[method](url("%20")),
        method,
        activation,
        400,
      );
      expectDocumented(
        await refused(() => http()[method](url(id))),
        method,
        activation,
        403,
      );
    }
    expectDocumented(await http().put(url(id + 2)), "put", activation, 404);
    github.down = true;
    expectDocumented(await http().get(list), "get", list, 503);
    expectDocumented(await http().put(url(id)), "put", activation, 503);
    github.down = false;
  });

  it("describes the moves of the board and their errors", async () => {
    const github = await testGithub();
    const repository = `openapi-move-${Math.floor(Math.random() * 1e12) + 1}`;
    const connection = app.get(MikroORM).em.getConnection();
    await connection.execute(
      `insert into tracked_repository (id, external_id, active, created_at, version)
       values (?, ?, true, now(), 1)`,
      [randomUUID(), repository],
    );
    await connection.execute(
      `insert into issue (id, repository_id, number, title, url, opened_at, labels,
         assignees, blocked_by, pull_requests, referenced_by)
       values (?, ?, 1, 'sample', ?, now(), '{}', '{}', '{}', '{}', '{}')`,
      [
        repository,
        repository,
        `https://github.example/acme/${repository}/issues/1`,
      ],
    );
    // The sign in keeps the token that a move writes with.
    const post = (endpoint: string) =>
      http()
        .post(`/v1/auth/${endpoint}`)
        .set("origin", new URL(process.env["AUTH_REDIRECT_URI"]!).origin);
    const started = await post("authorization");
    const { url } = started.body as { url: string };
    const signedInWith = await post("sign-in")
      .set("cookie", String(started.headers["set-cookie"]).split(";")[0]!)
      .send({
        code: github.authorize(url),
        state: new URL(url).searchParams.get("state"),
      })
      .expect(200);
    const route = "/v1/board/moves";
    const move = (id: string, column = "done") =>
      http().post(route).send({ id, column });

    github.patchStatus = 422;
    expectDocumented(await move(repository), "post", route, 422);
    github.patchStatus = 500;
    expectDocumented(await move(repository), "post", route, 503);
    github.patchStatus = null;
    await move(repository).expect(204);
    expect(document.paths[route]?.post?.responses).toHaveProperty("204");
    expectDocumented(await move(repository, "todo"), "post", route, 400);
    expectDocumented(await move("unknown"), "post", route, 404);
    const can = vi
      .spyOn(app.get<IAuthorizer>(AUTHORIZER), "can")
      .mockResolvedValue(false);
    expectDocumented(await move(repository), "post", route, 403);
    can.mockRestore();
    await post("sign-out")
      .set("cookie", String(signedInWith.headers["set-cookie"]).split(";")[0]!)
      .expect(204);
  });

  it("describes the issues of the board and their errors", async () => {
    const github = await testGithub();
    // The id of a repository is the one of GitHub, a number.
    const external = Math.floor(Math.random() * 1e12) + 1;
    const repository = String(external);
    const name = `openapi-issue-${external}`;
    github.repositories = [fakeRepository(external, name, null)];
    github.issueNumber = 1;
    await app
      .get(MikroORM)
      .em.getConnection()
      .execute(
        `insert into tracked_repository (id, external_id, active, created_at, version)
         values (?, ?, true, now(), 1)`,
        [randomUUID(), repository],
      );
    const post = (endpoint: string) =>
      http()
        .post(`/v1/auth/${endpoint}`)
        .set("origin", new URL(process.env["AUTH_REDIRECT_URI"]!).origin);
    const started = await post("authorization");
    const { url } = started.body as { url: string };
    const signedInWith = await post("sign-in")
      .set("cookie", String(started.headers["set-cookie"]).split(";")[0]!)
      .send({
        code: github.authorize(url),
        state: new URL(url).searchParams.get("state"),
      })
      .expect(200);
    const issues = "/v1/board/issues";
    const detail = "/v1/board/issues/detail";
    const comments = "/v1/board/comments";
    const create = (repositoryId = repository) =>
      http()
        .post(issues)
        .send({ repositoryId, type: "bug", title: "a", description: "" });

    const created = await create();
    expectDocumented(created, "post", issues, 201);
    const { id } = created.body as { id: string };
    expectDocumented(await create("1"), "post", issues, 404);
    expectDocumented(await create(" "), "post", issues, 400);
    github.postStatus = 422;
    expectDocumented(await create(), "post", issues, 422);
    github.postStatus = 500;
    expectDocumented(await create(), "post", issues, 503);
    expectDocumented(
      await http().post(comments).send({ id, body: "a" }),
      "post",
      comments,
      503,
    );
    github.postStatus = null;
    await http().post(comments).send({ id, body: "a" }).expect(204);
    await http().patch(issues).send({ id, title: "b" }).expect(204);
    expectDocumented(
      await http().patch(issues).send({ id }),
      "patch",
      issues,
      400,
    );
    github.queryAnswer = {
      data: {
        repository: {
          issue: {
            title: "b",
            body: null,
            author: null,
            comments: {
              totalCount: 1,
              nodes: [
                {
                  id: "IC_1",
                  body: "a",
                  createdAt: "2026-01-02T03:04:05Z",
                  author: null,
                },
              ],
            },
          },
        },
      },
    };
    const read = (card: string) => http().get(detail).query({ id: card });
    expectDocumented(await read(id), "get", detail, 200);
    expectDocumented(await read("unknown"), "get", detail, 404);
    for (const [route, method] of [
      [issues, "patch"],
      [comments, "post"],
    ] as const) {
      expect(document.paths[route]?.[method]?.responses).toHaveProperty("204");
    }
    expect(document.paths[detail]?.get?.parameters).toMatchObject([
      { name: "id", in: "query", required: true },
    ]);
    const can = vi
      .spyOn(app.get<IAuthorizer>(AUTHORIZER), "can")
      .mockResolvedValue(false);
    expectDocumented(await read(id), "get", detail, 403);
    can.mockRestore();
    await post("sign-out")
      .set("cookie", String(signedInWith.headers["set-cookie"]).split(";")[0]!)
      .expect(204);
  });

  it("describes the projects and their errors", async () => {
    const github = await testGithub();
    const external = Math.floor(Math.random() * 1e12) + 1;
    github.repositories = [
      fakeRepository(external, "sample-app", null),
      fakeRepository(external + 1, "sample-empty", null),
    ];
    const connection = app.get(MikroORM).em.getConnection();
    for (const id of [external, external + 1]) {
      await connection.execute(
        `insert into tracked_repository (id, external_id, active, created_at, version)
         values (?, ?, true, now(), 1)`,
        [randomUUID(), String(id)],
      );
    }
    // One release and one tag, so that the answer has every shape.
    await connection.execute(
      `insert into release (id, repository_id, tag, name, prerelease, url, published_at)
       values (?, ?, 'v1', null, false, 'https://github.example/v1', now())`,
      [randomUUID(), String(external)],
    );
    await connection.execute(
      `insert into tag (id, repository_id, name, sha, tagged_at)
       values (?, ?, 'v1', 'aaa', now())`,
      [randomUUID(), String(external)],
    );
    const projects = "/v1/projects";

    expectDocumented(await http().get(projects), "get", projects, 200);
    const can = vi
      .spyOn(app.get<IAuthorizer>(AUTHORIZER), "can")
      .mockResolvedValue(false);
    expectDocumented(await http().get(projects), "get", projects, 403);
    can.mockRestore();
    github.down = true;
    expectDocumented(await http().get(projects), "get", projects, 503);
    github.down = false;
  });

  it("describes the board and its errors", async () => {
    const id = `openapi-board-${Math.floor(Math.random() * 1e12) + 1}`;
    const url = (kind: string) => `https://github.example/acme/${id}/${kind}/1`;
    const connection = app.get(MikroORM).em.getConnection();
    // One issue with its pull request, so that the answer has every shape.
    await connection.execute(
      `insert into tracked_repository (id, external_id, active, created_at, version)
       values (?, ?, true, now(), 1)`,
      [randomUUID(), id],
    );
    await connection.execute(
      `insert into pull_request (id, repository_id, number, title, url, opened_at, draft,
         base_branch, head_branch, labels, assignees, referenced_by)
       values (?, ?, 1, 'sample', ?, now(), false, 'main', 'feat', '{}', '{}', '{}')`,
      [`${id}-pull`, id, url("pull")],
    );
    await connection.execute(
      `insert into issue (id, repository_id, number, title, url, opened_at, closed_at,
         close_reason, labels, assignees, blocked_by, pull_requests, referenced_by)
       values (?, ?, 1, 'sample', ?, now(), now(), 'duplicate', '{}', '{}', '{}', ?::text[], '{}')`,
      [`${id}-issue`, id, url("issues"), `{${id}-pull}`],
    );
    const board = "/v1/board";

    expectDocumented(await http().get(board), "get", board, 200);
    const can = vi
      .spyOn(app.get<IAuthorizer>(AUTHORIZER), "can")
      .mockResolvedValue(false);
    expectDocumented(await http().get(board), "get", board, 403);
    can.mockRestore();
  });
});
