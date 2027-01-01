// Needs PostgreSQL, with the migrations of the api and the worker, and Redis.
import { randomInt } from "node:crypto";
import type { ICommandBus } from "@jsisques/ddd-kit/application";
import { COMMAND_BUS } from "@jsisques/nestjs-kit/cqrs";
import { EntityManager } from "@mikro-orm/postgresql";
import type { INestApplication } from "@nestjs/common";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { TimelineProjectCommand } from "../src/contexts/history/application/commands/timeline-project/timeline-project.command";
import { TimelineBuilderFactory } from "../src/contexts/history/domain/builders/timeline/timeline-builder.factory";
import type {
  IGithubFact,
  IGithubFactChange,
  IGithubSubject,
  IGithubSubjectType,
} from "../src/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import {
  type ITimelineWriteRepository,
  TIMELINE_WRITE_REPOSITORY_TOKEN,
} from "../src/contexts/history/domain/repositories/timeline-write/timeline-write.repository";
import { TimelineIdValueObject } from "../src/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";
import { openQueue } from "./queue";
import { startApp } from "./start-app";

const TABLES = ["issue", "pull_request", "commit", "release", "tag"];

const day = (n: number) => `2026-01-0${n}T00:00:00Z`;

/** At least one fact for each table, in the order in which they happened. */
function historyOf(repository: string): IGithubFact[] {
  const subject = (type: IGithubSubjectType, id: string): IGithubSubject => ({
    repositoryId: repository,
    type,
    id,
  });
  const fact = (
    of: IGithubSubject,
    n: number,
    change: IGithubFactChange,
  ): IGithubFact => ({
    ...change,
    subject: of,
    happenedAt: day(n),
    actor: { login: "ana", type: "user" },
  });
  const issue = subject("issue", "1");
  const pull = subject("pull-request", "2");

  return [
    fact(issue, 1, {
      kind: "issue-opened",
      details: { title: "A bug", url: "u/1" },
    }),
    fact(issue, 2, { kind: "labeled", details: { id: "L1", name: "bug, 1" } }),
    fact(issue, 3, { kind: "renamed", details: { from: "A bug", to: "X" } }),
    fact(issue, 4, { kind: "linked", details: { source: pull } }),
    fact(issue, 5, {
      kind: "closed",
      details: { reason: "completed", by: pull },
    }),
    fact(pull, 2, {
      kind: "pull-request-opened",
      details: {
        title: "A fix",
        url: "u/2",
        draft: true,
        baseBranch: "main",
        headBranch: "fix",
      },
    }),
    fact(pull, 3, { kind: "ready-for-review", details: {} }),
    fact(pull, 5, {
      kind: "merged",
      details: { sha: "aaa", additions: 5, deletions: 2 },
    }),
    fact(subject("commit", "aaa"), 5, {
      kind: "committed",
      details: { authorName: null, parents: 1, additions: 5, deletions: 2 },
    }),
    fact(subject("release", "90"), 6, {
      kind: "release-published",
      details: { tag: "v1", name: "One", prerelease: false, url: "u/90" },
    }),
    fact(subject("tag", "v1"), 6, {
      kind: "tag-created",
      details: { sha: "aaa" },
    }),
  ];
}

describe("Projections (e2e)", () => {
  const first = randomInt(2_000_000_000, 2_100_000_000);
  const repositories: string[] = [];
  let queues: ReturnType<typeof openQueue>[];
  let app: INestApplication;

  const sql = <T = Record<string, unknown>>(
    query: string,
    params: unknown[] = [],
  ) => app.get(EntityManager).fork().execute<T[]>(query, params);

  const newRepository = () => {
    const id = String(first + repositories.length);
    repositories.push(id);
    return id;
  };

  const project = () =>
    app.get<ICommandBus>(COMMAND_BUS).dispatch(new TimelineProjectCommand());

  async function append(fact: IGithubFact): Promise<void> {
    const timelines = app.get<ITimelineWriteRepository>(
      TIMELINE_WRITE_REPOSITORY_TOKEN,
    );
    const id = TimelineIdValueObject.of(fact.subject);
    const timeline =
      (await timelines.findById(id)) ??
      new TimelineBuilderFactory().create().withId(id).build();
    timeline.observe(fact);
    await timelines.save(timeline);
  }

  /** The rows of a repository, by table. */
  async function rows(repository: string) {
    const found: Record<string, Record<string, unknown>[]> = {};
    for (const table of TABLES) {
      found[table] = await sql(
        `select * from "${table}" where repository_id = ? order by id`,
        [repository],
      );
    }
    return found;
  }

  const checkpoint = async () => {
    const [row] = await sql<{ position: string }>(
      "select position from timeline_projection",
    );
    return row && Number(row.position);
  };

  const lastPosition = async () => {
    const [row] = await sql<{ position: string }>(
      "select max(position) as position from stored_events",
    );
    return Number(row!.position);
  };

  /** The row versions change when a row is written, even with the same data. */
  const writes = (repository: string) =>
    sql(
      `select xmin::text from issue where repository_id = ?
        union all select xmin::text from timeline_projection`,
      [repository],
    );

  beforeAll(async () => {
    // The tests project by hand: the schedules must not run at once with them.
    queues = [openQueue("repository-import"), openQueue("timeline-projection")];
    for (const { queue } of queues) await queue.pause();
    app = await startApp();
  });

  afterAll(async () => {
    for (const repository of repositories) {
      await sql("delete from stored_events where stream like ?", [
        `timeline:string:${repository}/%`,
      ]);
      for (const table of TABLES) {
        await sql(`delete from "${table}" where repository_id = ?`, [
          repository,
        ]);
      }
    }
    await app.close();
    for (const queue of queues) await queue.remove();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("applies each new fact once", async () => {
    const id = newRepository();
    for (const fact of historyOf(id)) await append(fact);

    await project();

    const built = await rows(id);
    expect(built["issue"]).toEqual([
      expect.objectContaining({
        id: `${id}/issue/1`,
        number: 1,
        title: "X",
        labels: ["bug, 1"],
        close_reason: "completed",
        pull_requests: [`${id}/pull-request/2`],
      }),
    ]);
    expect(built["pull_request"]).toEqual([
      expect.objectContaining({ draft: false, additions: 5 }),
    ]);
    expect(built["commit"]).toEqual([expect.objectContaining({ sha: "aaa" })]);
    expect(built["release"]).toEqual([expect.objectContaining({ tag: "v1" })]);
    expect(built["tag"]).toEqual([expect.objectContaining({ name: "v1" })]);
    await expect(checkpoint()).resolves.toBe(await lastPosition());

    const before = await writes(id);
    await project();
    await expect(writes(id)).resolves.toEqual(before);

    await append({
      ...historyOf(id)[0]!,
      kind: "reopened",
      details: {},
      happenedAt: day(7),
    });
    await project();

    await expect(rows(id)).resolves.toEqual({
      ...built,
      issue: [{ ...built["issue"]![0], closed_at: null, close_reason: null }],
    });
    await expect(checkpoint()).resolves.toBe(await lastPosition());
  });

  it("builds the same rows again when the checkpoint is deleted", async () => {
    const id = newRepository();
    for (const fact of historyOf(id)) await append(fact);
    await project();
    const built = await rows(id);

    await sql("delete from timeline_projection");
    await sql("update issue set title = 'corrupted' where repository_id = ?", [
      id,
    ]);
    await sql(
      `insert into tag (id, repository_id, name, sha, tagged_at)
        values (?, ?, 'stray', 'x', now())`,
      [`${id}/tag/stray`, id],
    );
    await project();

    await expect(rows(id)).resolves.toEqual(built);
    await expect(checkpoint()).resolves.toBe(await lastPosition());
  });

  it("gives the same rows whatever the order in which the facts were stored", async () => {
    const inOrder = newRepository();
    const reversed = newRepository();
    for (const fact of historyOf(inOrder)) await append(fact);
    await project();
    // One at a time, so the openings arrive after the rest.
    for (const fact of historyOf(reversed).reverse()) {
      await append(fact);
      await project();
    }

    const expected = JSON.stringify(await rows(inOrder));
    expect(JSON.stringify(await rows(reversed))).toBe(
      expected.replaceAll(inOrder, reversed),
    );
  });

  it("keeps the rows and the checkpoint when it fails midway", async () => {
    const id = newRepository();
    for (const fact of historyOf(id)) await append(fact);
    await project();
    const built = await rows(id);
    const position = await checkpoint();
    await append({
      ...historyOf(id)[0]!,
      kind: "renamed",
      details: { from: "X", to: "Y" },
      happenedAt: day(7),
    });
    // The last write, after the rows.
    const fail = () =>
      vi
        .spyOn(EntityManager.prototype, "nativeUpdate")
        .mockRejectedValueOnce(new Error("the database is gone"));

    fail();
    await expect(project()).rejects.toThrow("the database is gone");

    await expect(rows(id)).resolves.toEqual(built);
    await expect(checkpoint()).resolves.toBe(position);

    // A rebuild also empties the tables before it fails.
    await sql("delete from timeline_projection");
    fail();
    await expect(project()).rejects.toThrow("the database is gone");

    await expect(rows(id)).resolves.toEqual(built);
    await expect(checkpoint()).resolves.toBeUndefined();

    await project();

    await expect(rows(id)).resolves.toMatchObject({ issue: [{ title: "Y" }] });
  });
});
