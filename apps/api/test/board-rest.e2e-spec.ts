// Needs the migrations of the api and of the worker applied.
// The database is shared: it only reads the items of projects that it names.
import { randomUUID } from "node:crypto";
import type { IAuthorizer } from "@jsisques/ddd-kit/transport";
import { AUTHORIZER } from "@jsisques/nestjs-kit/auth";
import { MikroORM } from "@mikro-orm/core";
import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { signedIn, startApp } from "./start-app";

const run = Math.floor(Math.random() * 1e12) + 1;
const ago = (days: number) => new Date(Date.now() - days * 86_400_000);
// The repositories of the test, by the name in the url of their newest rows.
const app1 = `board-app-${run}`;
const docs = `board-docs-${run}`;
const old = `board-old-${run}`;
const renamed = `board-renamed-${run}`;
const off = `board-off-${run}`;
const names = [app1, docs, old, renamed, off];
const repositoryId = (name: string) => `${run}-${names.indexOf(name)}`;
const link = (name: string, kind: "issues" | "pull", number: number) =>
  `https://github.example/acme/${name}/${kind}/${number}`;

describe("Board over REST (e2e)", () => {
  let app: INestApplication;
  let user: Awaited<ReturnType<typeof signedIn>>;
  let number = 0;
  const execute = (sql: string, values: unknown[]) =>
    app.get(MikroORM).em.getConnection().execute(sql, values);

  async function repository(name: string, active = true): Promise<void> {
    await execute(
      `insert into tracked_repository (id, external_id, active, created_at, version)
       values (?, ?, ?, now(), 1)`,
      [randomUUID(), repositoryId(name), active],
    );
  }

  async function issue(
    name: string,
    title: string,
    row: {
      openedAt?: Date;
      closedAt?: Date;
      closeReason?: string;
      statusId?: string;
      pullRequests?: string[];
      url?: string;
    } = {},
  ): Promise<void> {
    number += 1;
    await execute(
      `insert into issue (id, repository_id, number, title, url, opened_at, closed_at,
         close_reason, status_id, status_name, labels, assignees, blocked_by,
         pull_requests, referenced_by)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', '{}', '{}', ?::text[], '{}')`,
      [
        `${run}-${title}`,
        repositoryId(name),
        number,
        title,
        link(row.url ?? name, "issues", number),
        row.openedAt ?? ago(100 - number),
        row.closedAt ?? null,
        row.closeReason ?? null,
        row.statusId ?? null,
        row.statusId ? `Status ${row.statusId}` : null,
        `{${(row.pullRequests ?? []).map((id) => `${run}-${id}`).join(",")}}`,
      ],
    );
  }

  async function pullRequest(
    name: string,
    title: string,
    row: {
      draft?: boolean;
      closedAt?: Date;
      mergedAt?: Date;
      labels?: string;
    } = {},
  ): Promise<void> {
    number += 1;
    await execute(
      `insert into pull_request (id, repository_id, number, title, url, opened_at, draft,
         base_branch, head_branch, closed_at, merged_at, labels, assignees, referenced_by)
       values (?, ?, ?, ?, ?, ?, ?, 'main', 'feat', ?, ?, ?::text[], '{}', '{}')`,
      [
        `${run}-${title}`,
        repositoryId(name),
        number,
        title,
        link(name, "pull", number),
        ago(100 - number),
        row.draft ?? false,
        row.closedAt ?? null,
        row.mergedAt ?? null,
        row.labels ?? "{}",
      ],
    );
  }

  /** The items of the projects of the test. */
  async function board() {
    const { body } = await user.get("/v1/board").expect(200);
    return (
      body.items as { project: string; title: string; column: string }[]
    ).filter(({ project }) => names.includes(project));
  }
  const item = async (title: string) =>
    (await board()).find((found) => found.title === title);

  beforeAll(async () => {
    app = await startApp();
    user = await signedIn(app);
    for (const name of [app1, docs, old, renamed]) await repository(name);
    await repository(off, false);

    await pullRequest(docs, "merged", {
      closedAt: ago(40),
      mergedAt: ago(40),
    });
    await pullRequest(app1, "draft", { draft: true });
    await pullRequest(app1, "lonely draft", { draft: true });
    await pullRequest(app1, "release", { labels: '{"autorelease: pending"}' });
    await pullRequest(app1, "lonely closed", { closedAt: ago(1) });
    await pullRequest(off, "inactive pull request");

    await issue(app1, "untriaged", { pullRequests: ["merged", "draft"] });
    await issue(app1, "todo", { statusId: "3" });
    await issue(app1, "doing", {
      statusId: "4",
      pullRequests: ["draft", "inactive pull request", "no row"],
    });
    await issue(docs, "reviewing", { statusId: "8" });
    await issue(app1, "recent", { statusId: "4", closedAt: ago(13) });
    await issue(app1, "not planned", {
      closedAt: ago(2),
      closeReason: "not-planned",
    });
    await issue(app1, "stale", { statusId: "5", closedAt: ago(15) });
    await issue(off, "inactive issue");
    await issue(renamed, "before the rename", {
      url: old,
      openedAt: ago(99),
    });
    await issue(renamed, "after the rename", { openedAt: ago(1) });
  });

  afterAll(async () => {
    await app.close();
  });

  it("puts each issue of an active repository in its column, newest first", async () => {
    const found = await board();

    expect(found.map(({ title, column }) => [title, column])).toEqual([
      ["after the rename", "backlog"],
      ["not planned", "done"],
      ["recent", "done"],
      ["reviewing", "in-review"],
      ["doing", "in-progress"],
      ["todo", "backlog"],
      ["untriaged", "backlog"],
      ["lonely draft", "in-review"],
      ["before the rename", "backlog"],
    ]);
  });

  it("gives every field of an issue, and its pull requests of other repositories", async () => {
    await expect(item("untriaged")).resolves.toEqual({
      id: `${run}-untriaged`,
      type: "issue",
      project: app1,
      number: 7,
      title: "untriaged",
      url: link(app1, "issues", 7),
      column: "backlog",
      status: null,
      closeReason: null,
      draft: false,
      pullRequests: [
        {
          project: docs,
          number: 1,
          title: "merged",
          url: link(docs, "pull", 1),
          state: "merged",
        },
        {
          project: app1,
          number: 2,
          title: "draft",
          url: link(app1, "pull", 2),
          state: "draft",
        },
      ],
    });
    await expect(item("not planned")).resolves.toMatchObject({
      closeReason: "not-planned",
    });
    await expect(item("recent")).resolves.toMatchObject({
      status: "Status 4",
      closeReason: null,
    });
  });

  it("hangs a pull request from each issue, and leaves out the ones of no active repository", async () => {
    await expect(item("doing")).resolves.toMatchObject({
      pullRequests: [{ title: "draft" }],
    });
    await expect(item("draft")).resolves.toBeUndefined();
  });

  it("gives its own card to an open pull request with no issue", async () => {
    await expect(item("lonely draft")).resolves.toMatchObject({
      type: "pull-request",
      project: app1,
      column: "in-review",
      status: null,
      closeReason: null,
      draft: true,
      pullRequests: [],
    });
    await expect(item("release")).resolves.toBeUndefined();
    await expect(item("lonely closed")).resolves.toBeUndefined();
    await expect(item("inactive pull request")).resolves.toBeUndefined();
  });

  it("names a renamed repository as its newest row", async () => {
    await expect(item("before the rename")).resolves.toMatchObject({
      project: renamed,
      url: expect.stringContaining(`/${old}/`),
    });
  });

  it("asks for the permission", async () => {
    // The owner has them all, so the authorizer is made to refuse.
    const can = vi
      .spyOn(app.get<IAuthorizer>(AUTHORIZER), "can")
      .mockResolvedValue(false);
    await user.get("/v1/board").expect(403);
    can.mockImplementation(
      async (_userId, _tenantId, permission) => permission === "board.read",
    );
    await user.get("/v1/board").expect(200);
    can.mockRestore();
  });
});
