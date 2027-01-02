// Needs the migrations applied.
// Its repositories have ids that no one else writes. Nothing else is read.
import type { IAuthorizer } from "@jsisques/ddd-kit/transport";
import { AUTHORIZER } from "@jsisques/nestjs-kit/auth";
import { MikroORM } from "@mikro-orm/core";
import type { INestApplication } from "@nestjs/common";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { TrackedRepositoryEntity } from "../src/contexts/repositories/infrastructure/persistence/mikro-orm/entities/tracked-repository/tracked-repository.entity";
import { fakeRepository, testGithub } from "./fake-github";
import { signedIn, startApp } from "./start-app";

const base = Math.floor(Math.random() * 1e12) + 1;
const url = (id: string) => `/v1/repositories/${id}/activation`;

describe("Repositories over REST (e2e)", () => {
  let app: INestApplication;
  let github: Awaited<ReturnType<typeof testGithub>>;
  let user: Awaited<ReturnType<typeof signedIn>>;
  let next = base;
  /** A new repository of the installation, which was never activated. */
  let id: string;
  /** The id that GitHub gives to the repository `offset` places after `id`. */
  const numberOf = (offset: number) => Number(id) + offset;
  const idOf = (offset: number) => String(numberOf(offset));
  const http = () => user;
  const stored = (repository: string) =>
    app
      .get(MikroORM)
      .em.fork()
      .findOne(TrackedRepositoryEntity, { externalId: repository });
  const listed = async () => (await http().get("/v1/repositories")).body.items;

  beforeAll(async () => {
    app = await startApp();
    github = await testGithub();
    user = await signedIn(app);
  });

  beforeEach(() => {
    id = String(next);
    next += 10;
    Object.assign(github, {
      installed: true,
      suspended: false,
      down: false,
      repositories: [
        fakeRepository(numberOf(0), "sample-docs", "2026-01-02T03:04:05Z"),
        fakeRepository(numberOf(1), "sample-empty", null),
        fakeRepository(numberOf(2), "sample-app", "2026-03-01T00:00:00Z"),
      ],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it("lists what the installation sees, all pending, and stores none", async () => {
    const { body } = await http().get("/v1/repositories").expect(200);

    const expected = (repository: string, name: string, pushedAt: unknown) => ({
      id: repository,
      name,
      url: `https://github.example/acme/${name}`,
      private: false,
      fork: false,
      pushedAt,
      active: false,
    });
    expect(body).toEqual({
      items: [
        expected(idOf(2), "sample-app", "2026-03-01T00:00:00.000Z"),
        expected(id, "sample-docs", "2026-01-02T03:04:05.000Z"),
        expected(idOf(1), "sample-empty", null),
      ],
    });
    for (const offset of [0, 1, 2]) {
      await expect(stored(idOf(offset))).resolves.toBeNull();
    }
  });

  it("lists every page of the installation", async () => {
    github.repositories = Array.from({ length: 101 }, (_, index) =>
      fakeRepository(numberOf(100 + index), `sample-${index}`, null),
    );

    await expect(listed()).resolves.toHaveLength(101);
  });

  it("activates and deactivates a repository, and keeps its row", async () => {
    await http().put(url(id)).expect(204);
    await expect(stored(id)).resolves.toMatchObject({
      active: true,
      version: 1,
    });
    await expect(listed()).resolves.toContainEqual(
      expect.objectContaining({ id, active: true }),
    );

    await http().put(url(id)).expect(204);
    await expect(stored(id)).resolves.toMatchObject({ version: 1 });

    await http().delete(url(id)).expect(204);
    await http().delete(url(id)).expect(204);
    await expect(stored(id)).resolves.toMatchObject({
      active: false,
      version: 2,
    });
    await expect(listed()).resolves.toContainEqual(
      expect.objectContaining({ id, active: false }),
    );

    await http().put(url(id)).expect(204);
    await expect(stored(id)).resolves.toMatchObject({
      active: true,
      version: 3,
    });
  });

  it("stores a UUID v7 of ours and the id of GitHub", async () => {
    await http().put(url(id)).expect(204);

    const rows = await app
      .get(MikroORM)
      .em.getConnection()
      .execute("select * from tracked_repository where external_id = ?", [id]);
    expect(rows).toEqual([
      expect.objectContaining({
        id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-/),
        external_id: id,
      }),
    ]);
  });

  it("keeps one row for two first activations at once", async () => {
    const answers = await Promise.all([
      http().put(url(id)),
      http().put(url(id)),
    ]);

    // The loser conflicts, or comes late and finds it already active.
    const statuses = answers.map(({ status }) => status).sort();
    expect([
      [204, 204],
      [204, 409],
    ]).toContainEqual(statuses);
    for (const { body, status } of answers) {
      if (status === 409)
        expect(body).toMatchObject({ code: "VERSION_CONFLICT" });
    }
    await expect(
      app
        .get(MikroORM)
        .em.fork()
        .count(TrackedRepositoryEntity, { externalId: id }),
    ).resolves.toBe(1);
  });

  it("deactivates one that was never activated, and stores nothing", async () => {
    await http().delete(url(id)).expect(204);

    await expect(stored(id)).resolves.toBeNull();
  });

  it("answers 404 to activating one outside the installation, and stores nothing", async () => {
    const { body } = await http()
      .put(url(idOf(5)))
      .expect(404);

    expect(body).toMatchObject({ code: "REPOSITORY_NOT_FOUND" });
    await expect(stored(idOf(5))).resolves.toBeNull();
  });

  it("knows no repository with an id that is not one of GitHub", async () => {
    const { body } = await http().put(url("nope")).expect(404);

    expect(body).toMatchObject({ code: "REPOSITORY_NOT_FOUND" });
    await http().delete(url("nope")).expect(204);
    await expect(stored("nope")).resolves.toBeNull();
  });

  it.each(["put", "delete"] as const)(
    "answers 400 to the %s of a blank id or one that is too long",
    async (method) => {
      for (const invalid of ["%20", "a".repeat(256)]) {
        const { body } = await http()[method](url(invalid)).expect(400);

        expect(body).toMatchObject({
          code: "INVALID_REQUEST",
          errors: [{ pointer: "#/externalId" }],
        });
      }
    },
  );

  it("asks for the permission of each operation", async () => {
    // The owner has them all, so the authorizer is made to say what each has.
    const can = vi.spyOn(app.get<IAuthorizer>(AUTHORIZER), "can");
    const grant = (...permissions: string[]) =>
      can.mockImplementation(async (_userId, _tenantId, permission) =>
        permissions.includes(permission),
      );

    grant("repositories.read");
    await http().get("/v1/repositories").expect(200);
    await http().put(url(id)).expect(403);
    await expect(stored(id)).resolves.toBeNull();
    grant();
    await http().get("/v1/repositories").expect(403);
    grant("repositories.write");
    await http().put(url(id)).expect(204);
    grant("repositories.read");
    await http().delete(url(id)).expect(403);
    await expect(stored(id)).resolves.toMatchObject({ active: true });
    can.mockRestore();
  });

  it.each([
    ["GITHUB_APP_NOT_CONNECTED", "with no installation", { installed: false }],
    ["GITHUB_APP_NOT_CONNECTED", "with a suspended one", { suspended: true }],
    ["GITHUB_UNAVAILABLE", "when GitHub fails", { down: true }],
  ])("answers 503 %s %s", async (code, _, state) => {
    Object.assign(github, state);

    for (const request of [
      http().get("/v1/repositories"),
      http().put(url(id)),
    ]) {
      const { body } = await request.expect(503);

      expect(body).toMatchObject({ code });
    }
    await expect(stored(id)).resolves.toBeNull();
  });
});
