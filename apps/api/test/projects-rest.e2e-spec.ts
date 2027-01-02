// Needs the migrations of the api and of the worker applied.
// The database is shared: its repositories have ids that no one else writes.
import { randomInt, randomUUID } from "node:crypto";
import type { IAuthorizer } from "@jsisques/ddd-kit/transport";
import { AUTHORIZER } from "@jsisques/nestjs-kit/auth";
import { MikroORM } from "@mikro-orm/core";
import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { fakeRepository, testGithub } from "./fake-github";
import { signedIn, startApp } from "./start-app";

const run = randomInt(1e9, 2e9);
const app1 = String(run);
const empty = String(run + 1);
const off = String(run + 2);
const day = (n: number) => `2026-01-0${n}T00:00:00.000Z`;
const url = (name: string, tag: string) =>
  `https://github.example/acme/${name}/releases/tag/${tag}`;

describe("Projects over REST (e2e)", () => {
  let app: INestApplication;
  let github: Awaited<ReturnType<typeof testGithub>>;
  let user: Awaited<ReturnType<typeof signedIn>>;
  const execute = (sql: string, values: unknown[]) =>
    app.get(MikroORM).em.getConnection().execute(sql, values);

  const release = (
    repository: string,
    tag: string,
    published: number,
    prerelease = false,
  ) =>
    execute(
      `insert into release (id, repository_id, tag, name, prerelease, url, published_at)
       values (?, ?, ?, null, ?, ?, ?)`,
      [
        randomUUID(),
        repository,
        tag,
        prerelease,
        url("sample-app", tag),
        day(published),
      ],
    );

  const tag = (repository: string, name: string, tagged: number) =>
    execute(
      `insert into tag (id, repository_id, name, sha, tagged_at)
       values (?, ?, ?, 'aaa', ?)`,
      [randomUUID(), repository, name, day(tagged)],
    );

  const projects = async () =>
    (await user.get("/v1/projects").expect(200)).body.items as {
      id: string;
    }[];

  beforeAll(async () => {
    app = await startApp();
    github = await testGithub();
    user = await signedIn(app);
    github.repositories = [
      fakeRepository(run + 1, "sample-empty", null),
      fakeRepository(run + 2, "sample-off", null),
      fakeRepository(run, "sample-app", null),
    ];
    for (const [id, active] of [
      [app1, true],
      [empty, true],
      [off, false],
    ] as const) {
      await execute(
        `insert into tracked_repository (id, external_id, active, created_at, version)
         values (?, ?, ?, now(), 1)`,
        [randomUUID(), id, active],
      );
    }
    await release(app1, "v1.0.0", 1);
    await release(app1, "v1.1.0-rc", 3, true);
    await release(off, "v9", 1);
    await tag(app1, "v1.0.0", 1);
    await tag(app1, "v1.1.0-rc", 3);
    await tag(off, "v9", 1);
  });

  afterAll(async () => {
    await app.close();
  });

  const releaseOf = (name: string, published: number, prerelease = false) => ({
    tag: name,
    name: null,
    prerelease,
    url: url("sample-app", name),
    publishedAt: day(published),
  });

  it("gives each active repository with its version, releases and tags", async () => {
    await expect(projects()).resolves.toEqual([
      {
        id: app1,
        name: "sample-app",
        url: "https://github.example/acme/sample-app",
        currentVersion: {
          tag: "v1.0.0",
          url: url("sample-app", "v1.0.0"),
          date: day(1),
        },
        releases: [releaseOf("v1.1.0-rc", 3, true), releaseOf("v1.0.0", 1)],
        tags: [
          {
            name: "v1.1.0-rc",
            url: url("sample-app", "v1.1.0-rc"),
            taggedAt: day(3),
          },
          {
            name: "v1.0.0",
            url: url("sample-app", "v1.0.0"),
            taggedAt: day(1),
          },
        ],
      },
      {
        id: empty,
        name: "sample-empty",
        url: "https://github.example/acme/sample-empty",
        currentVersion: null,
        releases: [],
        tags: [],
      },
    ]);
  });

  it("shows a new release on the next read, without importing again", async () => {
    await projects();

    await release(app1, "v1.1.0", 5);

    const [found] = await projects();
    expect(found).toMatchObject({
      currentVersion: { tag: "v1.1.0", date: day(5) },
      releases: [{ tag: "v1.1.0" }, { tag: "v1.1.0-rc" }, { tag: "v1.0.0" }],
    });
  });

  it("asks for the permission", async () => {
    // The owner has them all, so the authorizer is made to refuse.
    const can = vi
      .spyOn(app.get<IAuthorizer>(AUTHORIZER), "can")
      .mockResolvedValue(false);
    await user.get("/v1/projects").expect(403);
    can.mockImplementation(
      async (_userId, _tenantId, permission) => permission === "projects.read",
    );
    await user.get("/v1/projects").expect(200);
    can.mockRestore();
  });

  it("answers 503 when GitHub is down", async () => {
    github.down = true;
    const { body } = await user.get("/v1/projects").expect(503);
    github.down = false;

    expect(body).toMatchObject({ code: "GITHUB_UNAVAILABLE" });
  });
});
