// Needs the migrations of the api and of the worker applied.
// The database is shared: it only changes and reads the cards of the projects that it names.
import { randomInt, randomUUID } from "node:crypto";
import type { IAuthorizer } from "@jsisques/ddd-kit/transport";
import { AUTHORIZER } from "@jsisques/nestjs-kit/auth";
import { MikroORM } from "@mikro-orm/core";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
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
import { accessToken } from "./access-token";
import { fakeRepository, testGithub } from "./fake-github";
import { signedIn, startApp } from "./start-app";

const project = `mcp-app-${randomUUID()}`;
const other = `mcp-docs-${randomUUID()}`;
const link = (name: string, path: string) =>
  `https://github.example/acme/${name}/${path}`;

describe("Board over MCP (e2e)", () => {
  let app: INestApplication;
  let client: Client;
  let github: Awaited<ReturnType<typeof testGithub>>;

  const execute = (sql: string, values: unknown[]) =>
    app.get(MikroORM).em.getConnection().execute(sql, values);

  async function issue(
    name: string,
    number: number,
    title: string,
    row: { closeReason?: string; statusId?: string; pullRequest?: string } = {},
  ) {
    await execute(
      `insert into issue (id, repository_id, number, title, url, opened_at, closed_at,
         close_reason, status_id, status_name, labels, assignees, blocked_by,
         pull_requests, referenced_by)
       values (?, ?, ?, ?, ?, now(), ?, ?, ?, ?, '{}', '{}', '{}', ?::text[], '{}')`,
      [
        `${name}-${number}`,
        name,
        number,
        title,
        link(name, `issues/${number}`),
        row.closeReason ? new Date() : null,
        row.closeReason ?? null,
        row.statusId ?? null,
        row.statusId ? "In progress" : null,
        row.pullRequest ? `{${row.pullRequest}}` : "{}",
      ],
    );
  }

  const call = async (name: string, args?: Record<string, unknown>) => {
    const result = await client.callTool(
      args ? { name, arguments: args } : { name },
    );
    const [content] = result.content as { text: string }[];
    return { isError: result.isError, answer: JSON.parse(content!.text) };
  };

  beforeAll(async () => {
    app = await startApp();
    github = await testGithub();
    for (const name of [project, other]) {
      await execute(
        `insert into tracked_repository (id, external_id, active, created_at, version)
         values (?, ?, true, now(), 1)`,
        [randomUUID(), name],
      );
    }
    await execute(
      `insert into pull_request (id, repository_id, number, title, url, opened_at, draft,
         base_branch, head_branch, labels, assignees, referenced_by)
       values (?, ?, 3, 'Fix it', ?, now(), false, 'main', 'feat', '{}', '{}', '{}')`,
      [`${project}-pull`, project, link(project, "pull/3")],
    );
    await issue(project, 1, "Doing", {
      statusId: "4",
      pullRequest: `${project}-pull`,
    });
    await issue(project, 2, "Dropped", { closeReason: "not-planned" });
    await issue(other, 1, "Write docs");

    const url = `${await app.getUrl()}/mcp`.replace("[::1]", "localhost");
    client = new Client({ name: "e2e", version: "1.0.0" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(url), {
        requestInit: {
          headers: { authorization: `Bearer ${process.env["MCP_TOKEN"]}` },
        },
      }),
    );
  });

  afterAll(async () => {
    await client.close();
    await app.close();
  });

  const READ = [
    "board-item-count-by-column",
    "board-item-find-issues",
    "board-item-find-pull-requests",
  ];
  const PROJECTS = ["project-find-all"];
  const WRITE = [
    "board-item-close",
    "board-item-comment",
    "board-item-create",
    "board-item-edit",
    "board-item-move",
  ];

  const ping = (token?: string) => {
    const sent = request(app.getHttpServer())
      .post("/mcp")
      .set("accept", "application/json, text/event-stream");
    if (token) sent.auth(token, { type: "bearer" });
    return sent.send({ jsonrpc: "2.0", id: 1, method: "ping" });
  };

  it("takes only its own token, which opens nothing else", async () => {
    for (const token of [undefined, "another", await accessToken()]) {
      const { headers } = await ping(token).expect(401);
      expect(headers["www-authenticate"]).toContain("Bearer");
    }
    await ping(process.env["MCP_TOKEN"]).expect(200);

    await request(app.getHttpServer())
      .get("/v1/board")
      .auth(process.env["MCP_TOKEN"]!, { type: "bearer" })
      .expect(401);
  });

  // An AI never deletes: before you add a tool here, see that it does not.
  it("offers these tools and no other, so none deletes", async () => {
    const { tools } = await client.listTools();

    expect(tools.map(({ name }) => name).sort()).toEqual(
      [...READ, ...PROJECTS, ...WRITE].sort(),
    );
    const projects = tools.find(({ name }) => name === "project-find-all")!;
    expect(projects.inputSchema.properties).toEqual({});
    for (const { name, inputSchema } of tools) {
      if (!READ.includes(name)) continue;
      expect(Object.keys(inputSchema.properties!)).toEqual([
        "text",
        "project",
        "notPlanned",
      ]);
      expect(inputSchema.required).toBeUndefined();
    }
  });

  it("counts the cards of each column", async () => {
    const { answer } = await call("board-item-count-by-column");

    expect(answer).toEqual(
      expect.arrayContaining([
        { project, backlog: 0, "in-progress": 1, "in-review": 0, done: 0 },
        {
          project: other,
          backlog: 1,
          "in-progress": 0,
          "in-review": 0,
          done: 0,
        },
      ]),
    );
  });

  it("finds the issues with the filters of the board", async () => {
    const titles = async (args: Record<string, unknown>) => {
      const { answer } = await call("board-item-find-issues", args);
      return (answer as { title: string }[]).map(({ title }) => title).sort();
    };

    await expect(titles({ project })).resolves.toEqual(["Doing"]);
    await expect(titles({ project, notPlanned: true })).resolves.toEqual([
      "Doing",
      "Dropped",
    ]);
    await expect(titles({ text: other.toUpperCase() })).resolves.toEqual([
      "Write docs",
    ]);
    const { answer } = await call("board-item-find-issues", { project });
    expect(answer).toEqual([
      {
        id: `${project}-1`,
        project,
        number: 1,
        title: "Doing",
        url: link(project, "issues/1"),
        column: "in-progress",
        status: "In progress",
        closeReason: null,
        pullRequests: [{ project, number: 3, state: "open" }],
      },
    ]);
  });

  it("finds the pull requests, with the issues that they close", async () => {
    await expect(
      call("board-item-find-pull-requests", { project }),
    ).resolves.toMatchObject({
      answer: [
        {
          project,
          number: 3,
          title: "Fix it",
          url: link(project, "pull/3"),
          state: "open",
          issues: [{ project, number: 1 }],
        },
      ],
    });
  });

  it("refuses a filter that it does not have", async () => {
    await expect(
      call("board-item-find-issues", { status: "Todo" }),
    ).resolves.toMatchObject({
      isError: true,
      answer: { code: "INVALID_REQUEST" },
    });
  });

  it("finds the projects, with the same data as REST", async () => {
    const id = randomInt(1e9, 2e9);
    github.repositories = [fakeRepository(id, project, null)];
    await execute(
      `insert into tracked_repository (id, external_id, active, created_at, version)
       values (?, ?, true, now(), 1)`,
      [randomUUID(), String(id)],
    );
    await execute(
      `insert into release (id, repository_id, tag, name, prerelease, url, published_at)
       values (?, ?, 'v1', 'One', false, ?, now())`,
      [randomUUID(), String(id), link(project, "releases/tag/v1")],
    );
    await execute(
      `insert into tag (id, repository_id, name, sha, tagged_at)
       values (?, ?, 'v1', 'aaa', now())`,
      [randomUUID(), String(id)],
    );

    const { answer } = await call("project-find-all");
    const { body } = await (
      await signedIn(app)
    )
      .get("/v1/projects")
      .expect(200);

    expect(answer).toEqual(body.items);
    expect(answer).toMatchObject([
      { id: String(id), currentVersion: { tag: "v1" } },
    ]);
    await expect(call("project-find-all", { project })).resolves.toMatchObject({
      isError: true,
      answer: { code: "INVALID_REQUEST" },
    });
  });

  describe("writes", () => {
    const run = randomInt(1e9, 2e9);
    const app1 = `write-app-${run}`;
    const app2 = `write-docs-${run}`;
    const url = (path: string) => `/repos/acme/${app1}/issues${path}`;

    beforeAll(async () => {
      github.issueNumber = randomInt(1e4, 1e8);
      github.repositories = [
        fakeRepository(run, app1, null),
        fakeRepository(run + 1, app2, null),
      ];
      for (const externalId of [run, run + 1]) {
        await execute(
          `insert into tracked_repository (id, external_id, active, created_at, version)
           values (?, ?, true, now(), 1)`,
          [randomUUID(), String(externalId)],
        );
      }
    });

    beforeEach(() => {
      github.patches.length = 0;
      github.posts.length = 0;
    });

    const draft = { type: "bug", title: "It fails", description: "a *note*" };
    const find = async (id: string) => {
      const { answer } = await call("board-item-find-issues", {
        project: app1,
      });
      return (answer as { id: string }[]).find((found) => found.id === id);
    };

    it("creates, edits, comments, moves and closes an issue as the App", async () => {
      const created = await call("board-item-create", {
        ...draft,
        // Not as it is in GitHub.
        repositoryName: `Write App ${run}`,
      });
      const number = github.issueNumber;
      const id = `${run}/issue/${number}`;
      expect(created).toEqual({
        isError: undefined,
        answer: { id, project: app1, number },
      });
      await expect(
        call("board-item-edit", { id, title: "It breaks" }),
      ).resolves.toMatchObject({ answer: { id } });
      await call("board-item-comment", { id, body: "a comment" });
      await call("board-item-move", { id, column: "in-progress" });
      await expect(find(id)).resolves.toMatchObject({
        title: "It breaks",
        column: "in-progress",
      });
      await call("board-item-close", { id });
      await expect(find(id)).resolves.toMatchObject({
        column: "done",
        closeReason: "completed",
      });

      expect(github.posts).toMatchObject([
        {
          path: url(""),
          body: { title: "It fails", body: "a *note*", labels: ["bug"] },
        },
        { path: url(`/${number}/comments`), body: { body: "a comment" } },
      ]);
      expect(github.patches).toMatchObject([
        { path: url(`/${number}`), body: { title: "It breaks" } },
        { path: url(`/${number}`), body: { status: "In progress" } },
        { path: url(`/${number}`), body: { status: "Done" } },
      ]);
      // GitHub shows as the author the one of the token.
      for (const { token } of [...github.posts, ...github.patches]) {
        expect(github.installationTokens).toContain(token);
      }
    });

    it.each([
      ["no repository", {}, { code: "INVALID_REQUEST", status: 400 }],
      [
        "an ambiguous one",
        { repositoryName: `write ${run}` },
        {
          code: "BOARD_REPOSITORY_AMBIGUOUS",
          status: 409,
          message: `write ${run} can be any of these repositories: ${app1}, ${app2}`,
        },
      ],
      [
        "an unknown one",
        { repositoryName: "unknown" },
        { code: "BOARD_REPOSITORY_NOT_FOUND", status: 404 },
      ],
    ])("creates nothing with %s", async (_, repository, answer) => {
      await expect(
        call("board-item-create", { ...draft, ...repository }),
      ).resolves.toMatchObject({ isError: true, answer });
      expect(github.posts).toEqual([]);
    });
  });

  it("asks for the permission of each tool", async () => {
    // The owner has them all, so the authorizer is made to refuse.
    const can = vi.spyOn(app.get<IAuthorizer>(AUTHORIZER), "can");
    try {
      for (const [permission, tools] of [
        ["board.read", READ],
        ["board.write", WRITE],
        ["projects.read", PROJECTS],
      ] as const) {
        can.mockImplementation(
          async (_user, _tenant, name) => name !== permission,
        );
        for (const name of tools) {
          await expect(call(name, {})).resolves.toMatchObject({
            isError: true,
            answer: { code: "FORBIDDEN" },
          });
        }
      }
    } finally {
      can.mockRestore();
    }
    await (await signedIn(app)).get("/v1/board").expect(200);
  });
});
