// Needs the migrations of the api and of the worker applied.
// The database is shared: it only reads the cards of the projects that it names.
import { randomUUID } from "node:crypto";
import type { IAuthorizer } from "@jsisques/ddd-kit/transport";
import { AUTHORIZER } from "@jsisques/nestjs-kit/auth";
import { MikroORM } from "@mikro-orm/core";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { accessToken } from "./access-token";
import { signedIn, startApp } from "./start-app";

const project = `mcp-app-${randomUUID()}`;
const other = `mcp-docs-${randomUUID()}`;
const link = (name: string, path: string) =>
  `https://github.example/acme/${name}/${path}`;

describe("Board over MCP (e2e)", () => {
  let app: INestApplication;
  let client: Client;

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

  /** Without the ones of other contexts. */
  const boardTools = async () =>
    (await client.listTools()).tools.filter(({ name }) =>
      name.startsWith("board-item-"),
    );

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

  it("offers the tools, which only read", async () => {
    const tools = await boardTools();

    expect(tools.map(({ name }) => name).sort()).toEqual([
      "board-item-count-by-column",
      "board-item-find-issues",
      "board-item-find-pull-requests",
    ]);
    for (const { inputSchema } of tools) {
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

  it("asks for the permission to read the board", async () => {
    const tools = await boardTools();
    // The owner has them all, so the authorizer is made to refuse.
    const can = vi
      .spyOn(app.get<IAuthorizer>(AUTHORIZER), "can")
      .mockImplementation(
        async (_user, _tenant, name) => name !== "board.read",
      );
    try {
      for (const { name } of tools) {
        await expect(call(name, {})).resolves.toMatchObject({ isError: true });
      }
    } finally {
      can.mockRestore();
    }
    await (await signedIn(app)).get("/v1/board").expect(200);
  });
});
