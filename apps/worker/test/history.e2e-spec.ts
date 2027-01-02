// Needs PostgreSQL, with the migrations of the api and the worker, and Redis.
import { randomInt, randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import type { ICommandBus, ILogger } from "@jsisques/ddd-kit/application";
import { COMMAND_BUS } from "@jsisques/nestjs-kit/cqrs";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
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
import { RepositoryImportAdvanceCommand } from "../src/contexts/history/application/commands/repository-import-advance/repository-import-advance.command";
import { TimelineProjectCommand } from "../src/contexts/history/application/commands/timeline-project/timeline-project.command";
import {
  type ITimelineWriteRepository,
  TIMELINE_WRITE_REPOSITORY_TOKEN,
} from "../src/contexts/history/domain/repositories/timeline-write/timeline-write.repository";
import { RepositoryImportJob } from "../src/contexts/history/transport/cron/jobs/repository-import/repository-import.job";
import { startFakeGithub } from "./fake-github";
import { openQueue } from "./queue";
import { startApp } from "./start-app";

/** The facts of the history of the fake, as `<timeline> <key>`. */
const FACTS = [
  "commit/aaa committed",
  "commit/bbb committed",
  "issue/1 closed:2026-01-04T10:00:00.000Z",
  "issue/1 issue-opened",
  "issue/1 labeled:2026-01-02T10:00:00.000Z:LA_1",
  "issue/2 issue-opened",
  "issue/2 referenced:{id}/issue/1",
  "pull-request/3 merged",
  "pull-request/3 pull-request-opened",
  "pull-request/3 ready-for-review:2026-01-02T10:00:00.000Z",
  "release/90 release-published",
  "tag/v1.0.0 tag-created:bbb",
];

const streamsOf = (id: number) => `timeline:string:${id}/%`;

describe("History import (e2e)", () => {
  const url = process.env["GITHUB_API_URL"];
  const first = randomInt(1_000_000_000, 2_000_000_000);
  const ids: number[] = [];
  /** Rows that keep the repositories of others out of these tests. */
  let others: string[] = [];
  /** The imports of others, as they were. */
  let imports: { id: string; postponed_until: Date | null }[] = [];
  let github: Awaited<ReturnType<typeof startFakeGithub>>;
  let queue: ReturnType<typeof openQueue>;
  let projections: ReturnType<typeof openQueue>;
  let app: INestApplication;

  const sql = <T = Record<string, unknown>>(
    query: string,
    params: unknown[] = [],
  ) => app.get(EntityManager).fork().execute<T[]>(query, params);

  /** An id of its own in GitHub, oldest first. */
  async function track(active = true): Promise<number> {
    const id = first + ids.length;
    ids.push(id);
    github.repositories.add(id);
    await sql(
      `insert into tracked_repository (id, external_id, active, created_at, version)
        values (?, ?, ?, ?, 1)`,
      [randomUUID(), String(id), active, new Date(ids.length)],
    );
    return id;
  }

  const advance = () =>
    app
      .get<ICommandBus>(COMMAND_BUS)
      .dispatch(new RepositoryImportAdvanceCommand());

  async function importAll(): Promise<void> {
    while ((await advance()).id);
  }

  const found = async (id: number) =>
    (
      await sql<{
        collection: string;
        cursor: string | null;
        postponed_until: Date | null;
        completed_at: Date | null;
      }>("select * from repository_import where external_id = ?", [String(id)])
    )[0];

  /** The stored facts, with the id of the repository taken out. */
  const facts = async (id: number) =>
    (
      await sql<{ stream: string; event: { data: { key: string } } }>(
        "select stream, event from stored_events where stream like ?",
        [streamsOf(id)],
      )
    )
      .map(({ stream, event }) =>
        `${stream.slice(streamsOf(id).length - 1)} ${event.data.key}`.replace(
          String(id),
          "{id}",
        ),
      )
      .sort();

  const asked = (id: number) =>
    github.pages.filter((page) => page.repositoryId === id);

  const retryNow = (id: number) =>
    sql(
      "update repository_import set postponed_until = now() - interval '1 second' where external_id = ?",
      [String(id)],
    );

  beforeAll(async () => {
    github = await startFakeGithub();
    process.env["GITHUB_API_URL"] = github.url;
    // The tests drive the import: the schedule must not run it at once with them.
    queue = openQueue("repository-import");
    await queue.queue.pause();
    // Its facts must not reach the tables of the developer.
    projections = openQueue("timeline-projection");
    await projections.queue.pause();
    app = await startApp();
    others = (
      await sql<{ external_id: string }>(
        `insert into repository_import (id, external_id, collection, completed_at, created_at, version)
          select gen_random_uuid(), external_id, 'tags', now(), now(), 1 from tracked_repository
          on conflict (external_id) do nothing
          returning external_id`,
      )
    ).map(({ external_id }) => external_id);
    // A finished one is pending again after an hour: all are postponed.
    imports = await sql("select id, postponed_until from repository_import");
    await sql(
      "update repository_import set postponed_until = now() + interval '1 hour'",
    );
  });

  afterAll(async () => {
    const own = ids.map(String);
    for (const id of ids) {
      await sql("delete from stored_events where stream like ?", [
        streamsOf(id),
      ]);
      // The test of a new release projects.
      for (const table of [
        "issue",
        "pull_request",
        "commit",
        "release",
        "tag",
      ]) {
        await sql(`delete from "${table}" where repository_id = ?`, [
          String(id),
        ]);
      }
    }
    await sql("delete from repository_import where external_id in (?)", [
      [...own, ...others],
    ]);
    await sql("delete from tracked_repository where external_id in (?)", [own]);
    for (const { id, postponed_until } of imports) {
      await sql(
        "update repository_import set postponed_until = ? where id = ?",
        [postponed_until, id],
      );
    }
    await app.close();
    await queue.remove();
    await projections.remove();
    process.env["GITHUB_API_URL"] = url;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("imports the five collections of an active repository, and no inactive one", async () => {
    const inactive = await track(false);
    const id = await track();

    await app.get(RepositoryImportJob).run();

    await expect(facts(id)).resolves.toEqual(FACTS);
    await expect(found(id)).resolves.toMatchObject({
      collection: "tags",
      cursor: null,
      postponed_until: null,
      completed_at: expect.anything(),
    });
    expect(asked(id).map((page) => `${page.collection} ${page.page}`)).toEqual([
      "issues 0",
      "issues 1",
      "pull-requests 0",
      "commits 0",
      "commits 1",
      "releases 0",
      "tags 0",
    ]);
    expect(asked(inactive)).toEqual([]);
    await expect(found(inactive)).resolves.toBeUndefined();
    await expect(facts(inactive)).resolves.toEqual([]);
  });

  it("stores nothing new when a repository is imported again", async () => {
    const id = await track();
    await importAll();
    const positions = () =>
      sql("select position from stored_events where stream like ?", [
        streamsOf(id),
      ]);
    const before = await positions();
    expect(before).toHaveLength(FACTS.length);

    await sql("delete from repository_import where external_id = ?", [
      String(id),
    ]);
    await importAll();

    expect(asked(id)).toHaveLength(14);
    await expect(positions()).resolves.toEqual(before);
  });

  it("reads a repository again an hour after its import finished", async () => {
    const id = await track();
    await importAll();
    github.changed.add(id);
    const finishedAgo = (age: string) =>
      sql(
        `update repository_import set completed_at = now() - ?::interval
          where external_id = ?`,
        [age, String(id)],
      );

    await finishedAgo("59 minutes");
    await importAll();
    expect(asked(id)).toHaveLength(7);

    await finishedAgo("61 minutes");
    const start = Date.now();
    await importAll();

    expect(asked(id)).toHaveLength(14);
    const synced = await facts(id);
    const added = synced.filter((fact) => !FACTS.includes(fact));
    expect(added).toEqual([
      "issue/2 linked:2026-01-06T10:00:00.000Z:{id}/pull-request/3",
      expect.stringMatching(/^issue\/2 status-changed:.+:2$/),
    ]);
    expect(synced).toHaveLength(FACTS.length + added.length);
    const [status] = await sql<{
      event: { data: { details: object; happenedAt: string; actor: null } };
    }>(
      `select event from stored_events
        where stream like ? and event->'data'->>'kind' = 'status-changed'`,
      [streamsOf(id)],
    );
    expect(status!.event.data).toMatchObject({
      details: { status: { id: "2", name: "In progress" }, inferred: true },
      actor: null,
    });
    const readAt = Date.parse(status!.event.data.happenedAt);
    expect(readAt).toBeGreaterThanOrEqual(start);
    expect(readAt).toBeLessThanOrEqual(Date.now());

    await finishedAgo("61 minutes");
    await importAll();

    expect(asked(id)).toHaveLength(21);
    await expect(facts(id)).resolves.toEqual(synced);
  });

  it("stores and projects a release published after the first import", async () => {
    const id = await track();
    await importAll();
    github.released.add(id);
    await sql(
      `update repository_import set completed_at = now() - interval '61 minutes'
        where external_id = ?`,
      [String(id)],
    );

    await importAll();
    await app
      .get<ICommandBus>(COMMAND_BUS)
      .dispatch(new TimelineProjectCommand());

    await expect(facts(id)).resolves.toEqual(
      [...FACTS, "release/91 release-published"].sort(),
    );
    await expect(
      sql("select tag from release where repository_id = ? order by tag", [
        String(id),
      ]),
    ).resolves.toEqual([{ tag: "v1.0.0" }, { tag: "v2.0.0" }]);
  });

  it("ends with the same facts after GitHub fails in the middle", async () => {
    vi.spyOn(app.get<ILogger>(LOGGER), "log").mockImplementation(
      () => undefined,
    );
    const id = await track();
    github.failure = { collection: "commits", page: 1, status: 500 };

    await importAll();

    await expect(found(id)).resolves.toMatchObject({
      collection: "commits",
      cursor: "1",
      completed_at: null,
    });
    const { postponed_until } = (await found(id))!;
    expect(new Date(postponed_until!).getTime() - Date.now()).toBeGreaterThan(
      9 * 60_000,
    );

    await retryNow(id);
    await importAll();

    await expect(facts(id)).resolves.toEqual(FACTS);
  });

  it("stops when the repository is deactivated, and continues when it is activated", async () => {
    const id = await track();
    const activate = (active: boolean) =>
      sql("update tracked_repository set active = ? where external_id = ?", [
        active,
        String(id),
      ]);
    await advance();

    await activate(false);
    await importAll();
    expect(asked(id)).toHaveLength(1);

    await activate(true);
    await importAll();
    // The page that it already had is not asked for again.
    expect(asked(id)).toHaveLength(7);
    await expect(facts(id)).resolves.toEqual(FACTS);
  });

  it("keeps neither facts nor the cursor of a page that fails while stored", async () => {
    const id = await track();
    await advance();
    await advance();
    // The next page is the one of the pull requests.
    const before = { facts: await facts(id), import: await found(id) };
    const timelines = app.get<ITimelineWriteRepository>(
      TIMELINE_WRITE_REPOSITORY_TOKEN,
    );
    const save = timelines.save.bind(timelines);
    vi.spyOn(timelines, "save").mockImplementationOnce(async (timeline) => {
      await save(timeline);
      throw new Error("the database is gone");
    });

    await expect(advance()).rejects.toThrow("the database is gone");

    await expect(facts(id)).resolves.toEqual(before.facts);
    await expect(found(id)).resolves.toEqual(before.import);
    await importAll();
    await expect(facts(id)).resolves.toEqual(FACTS);
  });

  it("waits for the date of a rate limit and sends no request meanwhile", async () => {
    const id = await track();
    const other = await track();
    github.failure = {
      collection: "issues",
      page: 0,
      status: 429,
      headers: { "retry-after": "2" },
    };
    const start = Date.now();

    await advance();
    const requests = github.requests;
    await importAll();

    const { postponed_until } = (await found(id))!;
    const until = new Date(postponed_until!).getTime();
    expect(until).toBeGreaterThanOrEqual(start + 2_000);
    expect(until).toBeLessThan(Date.now() + 2_000);
    expect(github.requests).toBe(requests);
    expect(asked(other)).toEqual([]);

    await sleep(2_100);
    await importAll();

    await expect(facts(id)).resolves.toEqual(FACTS);
    await expect(facts(other)).resolves.toEqual(FACTS);
  });
});
