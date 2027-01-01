import { InMemoryEventStore } from "@jsisques/ddd-kit/infrastructure";
import { describe, expect, it } from "vitest";
import { TimelineAggregate } from "@/contexts/history/domain/aggregates/timeline/timeline.aggregate";
import { TimelineBuilderFactory } from "@/contexts/history/domain/builders/timeline/timeline-builder.factory";
import { FactObservedEvent } from "@/contexts/history/domain/events/fact-observed/fact-observed.event";
import type { IGithubFact } from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";
import { TIMELINE_EVENT_FACTORIES } from "@/contexts/history/infrastructure/constants/timeline-event-factories/timeline-event-factories.constants";
import { TimelineWriteMikroOrmRepository } from "./timeline-write-mikro-orm.repository";

const fact: IGithubFact = {
  kind: "reopened",
  details: {},
  subject: { repositoryId: "42", type: "issue", id: "7" },
  happenedAt: "2026-01-02T03:04:05Z",
  actor: { login: "ana", type: "user" },
};
const id = TimelineIdValueObject.of(fact.subject);
const builders = new TimelineBuilderFactory();
const newTimeline = () => builders.create().withId(id).build();

describe("TimelineWriteMikroOrmRepository", () => {
  it("finds nothing for a timeline with no facts", async () => {
    const repository = new TimelineWriteMikroOrmRepository(
      new InMemoryEventStore(),
      builders,
    );

    await expect(repository.findById(id)).resolves.toBeNull();
  });

  it("stores the facts in the stream of the timeline and rebuilds it", async () => {
    const store = new InMemoryEventStore();
    const repository = new TimelineWriteMikroOrmRepository(store, builders);
    const timeline = newTimeline();
    timeline.observe(fact);
    await repository.save(timeline);

    const found = await repository.findById(id);
    found!.observe(fact);
    await repository.save(found!);

    expect(found).toBeInstanceOf(TimelineAggregate);
    expect(found!.version).toBe(1);
    await expect(store.readAll(0)).resolves.toHaveLength(1);
  });

  it("knows how the event store builds a stored event again", () => {
    const timeline = newTimeline();
    timeline.observe(fact);
    const [event] = timeline.peekDomainEvents();
    const stored = JSON.parse(JSON.stringify(event)) as Parameters<
      (typeof TIMELINE_EVENT_FACTORIES)[string]
    >[0];

    const built = TIMELINE_EVENT_FACTORIES[FactObservedEvent.EVENT_NAME]!({
      ...stored,
      occurredAt: new Date(stored.occurredAt),
    });

    expect(built).toBeInstanceOf(FactObservedEvent);
    expect(built).toEqual(event);
  });
});
