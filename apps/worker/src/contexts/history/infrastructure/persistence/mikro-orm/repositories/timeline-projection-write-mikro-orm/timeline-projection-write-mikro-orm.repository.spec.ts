import { InMemoryEventStore } from "@jsisques/ddd-kit/infrastructure";
import type { EntityManager } from "@mikro-orm/postgresql";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TimelineBuilderFactory } from "@/contexts/history/domain/builders/timeline/timeline-builder.factory";
import type { IGithubFact } from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";
import { IssueEntity } from "@/contexts/history/infrastructure/persistence/mikro-orm/entities/issue/issue.entity";
import { TimelineMapper } from "@/contexts/history/infrastructure/persistence/mikro-orm/mappers/timeline/timeline.mapper";
import { TimelineWriteMikroOrmRepository } from "@/contexts/history/infrastructure/persistence/mikro-orm/repositories/timeline-write-mikro-orm/timeline-write-mikro-orm.repository";
import { TimelineProjectionWriteMikroOrmRepository } from "./timeline-projection-write-mikro-orm.repository";

const subject = { repositoryId: "42", type: "issue", id: "7" } as const;
const opened: IGithubFact = {
  kind: "issue-opened",
  details: { title: "A bug", url: "u/7" },
  subject,
  happenedAt: "2026-01-01T00:00:00Z",
  actor: null,
};
const renamed: IGithubFact = {
  kind: "renamed",
  details: { from: "A bug", to: "A crash" },
  subject,
  happenedAt: "2026-01-02T00:00:00Z",
  actor: null,
};

// The queries and the writes are proven by test/projections.
describe("TimelineProjectionWriteMikroOrmRepository", () => {
  const checkpoint = { position: 0 };
  const upsertMany = vi.fn();
  const nativeDelete = vi.fn();
  const nativeUpdate = vi.fn();
  const em = {
    fork: () => ({
      upsert: vi.fn(),
      findOneOrFail: async () => checkpoint,
      upsertMany,
      nativeDelete,
      nativeUpdate,
    }),
  } as unknown as EntityManager;
  const builders = new TimelineBuilderFactory();
  const id = TimelineIdValueObject.of(subject);

  let repository: TimelineProjectionWriteMikroOrmRepository;
  let timelines: TimelineWriteMikroOrmRepository;

  const store = async (fact: IGithubFact) => {
    const timeline =
      (await timelines.findById(id)) ?? builders.create().withId(id).build();
    timeline.observe(fact);
    await timelines.save(timeline);
  };
  const issues = () =>
    upsertMany.mock.calls.find(([entity]) => entity === IssueEntity)![1];

  beforeEach(() => {
    vi.clearAllMocks();
    checkpoint.position = 0;
    const events = new InMemoryEventStore();
    timelines = new TimelineWriteMikroOrmRepository(events, builders);
    repository = new TimelineProjectionWriteMikroOrmRepository(
      em,
      events,
      timelines,
      new TimelineMapper(),
    );
  });

  it("empties the tables and builds every row when there is no checkpoint", async () => {
    await store(opened);
    await store(renamed);
    const findById = vi.spyOn(timelines, "findById");

    await repository.catchUp();

    expect(nativeDelete).toHaveBeenCalledTimes(5);
    expect(issues()).toMatchObject([{ title: "A crash" }]);
    expect(findById).not.toHaveBeenCalled();
    expect(nativeUpdate).toHaveBeenCalledWith(
      expect.anything(),
      { id: 1 },
      { position: 2 },
    );
  });

  it("reads the whole timeline of a fact that is new", async () => {
    await store(opened);
    await store(renamed);
    checkpoint.position = 1;

    await repository.catchUp();

    expect(nativeDelete).not.toHaveBeenCalled();
    expect(issues()).toMatchObject([
      { title: "A crash", openedAt: new Date(opened.happenedAt) },
    ]);
  });

  it("writes nothing when there is nothing new", async () => {
    await store(opened);
    checkpoint.position = 1;

    await repository.catchUp();

    expect(upsertMany).not.toHaveBeenCalled();
    expect(nativeUpdate).not.toHaveBeenCalled();
  });
});
