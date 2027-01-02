import { describe, expect, it } from "vitest";
import { TimelineBuilderFactory } from "@/contexts/history/domain/builders/timeline/timeline-builder.factory";
import { FactObservedEvent } from "@/contexts/history/domain/events/fact-observed/fact-observed.event";
import type { IGithubFact } from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";

const subject = { repositoryId: "42", type: "issue", id: "7" } as const;

const labeled = (id: string): IGithubFact => ({
  kind: "labeled",
  details: { id, name: id },
  subject,
  happenedAt: "2026-01-02T03:04:05Z",
  actor: null,
});

const closed = (happenedAt: string): IGithubFact => ({
  kind: "closed",
  details: { reason: null, by: null },
  subject,
  happenedAt,
  actor: null,
});

const status = (
  id: string | null,
  happenedAt: string,
  { inferred = true, name = "Status" } = {},
): IGithubFact => ({
  kind: "status-changed",
  details: { status: id === null ? null : { id, name }, inferred },
  subject,
  happenedAt,
  actor: null,
});

const DAY_1 = "2026-01-01T00:00:00Z";
const DAY_2 = "2026-01-02T00:00:00Z";
const DAY_3 = "2026-01-03T00:00:00Z";

const timeline = () =>
  new TimelineBuilderFactory()
    .create()
    .withId(TimelineIdValueObject.of(subject))
    .build();

describe("TimelineAggregate", () => {
  it("records a fact with its key", () => {
    const aggregate = timeline();

    aggregate.observe(labeled("bug"));

    const [event] = aggregate.peekDomainEvents();
    expect(event).toBeInstanceOf(FactObservedEvent);
    expect(event!.data).toEqual({
      ...labeled("bug"),
      key: "labeled:2026-01-02T03:04:05.000Z:bug",
    });
    expect(event).toMatchObject({
      aggregateId: "42/issue/7",
      aggregateType: "TimelineAggregate",
      aggregateVersion: 1,
    });
    expect(aggregate.version).toBe(1);
  });

  it("stores a repeated fact once", () => {
    const aggregate = timeline();

    aggregate.observe(labeled("bug"));
    aggregate.observe(labeled("bug"));

    expect(aggregate.peekDomainEvents()).toHaveLength(1);
    expect(aggregate.version).toBe(1);
  });

  it("stores a repeated fact once after rehydrating", () => {
    const first = timeline();
    first.observe(labeled("bug"));
    const again = timeline();
    again.rehydrate(first.peekDomainEvents());

    again.observe(labeled("bug"));

    expect(again.peekDomainEvents()).toHaveLength(0);
    expect(again.version).toBe(1);
  });

  it("gives its facts, recorded or rehydrated, with their keys", () => {
    const first = timeline();
    first.observe(labeled("bug"));
    const again = timeline();
    again.rehydrate(first.peekDomainEvents());

    again.observe(labeled("docs"));

    expect(again.facts).toEqual([
      { ...labeled("bug"), key: "labeled:2026-01-02T03:04:05.000Z:bug" },
      { ...labeled("docs"), key: "labeled:2026-01-02T03:04:05.000Z:docs" },
    ]);
  });

  it("takes two labels of the same second as two facts", () => {
    const aggregate = timeline();

    aggregate.observe(labeled("bug"));
    aggregate.observe(labeled("docs"));

    expect(aggregate.peekDomainEvents()).toHaveLength(2);
  });

  it("takes an issue closed twice at different times as two facts", () => {
    const aggregate = timeline();

    aggregate.observe(closed("2026-01-02T03:04:05Z"));
    aggregate.observe(closed("2026-01-03T03:04:05Z"));

    expect(aggregate.peekDomainEvents()).toHaveLength(2);
  });

  it.each<[string, IGithubFact[], IGithubFact, number]>([
    ["no status of one with none", [], status(null, DAY_1), 0],
    ["the first status", [], status("2", DAY_1), 1],
    ["the known status", [status("2", DAY_1)], status("2", DAY_2), 0],
    [
      "the known status with another name",
      [status("2", DAY_1)],
      status("2", DAY_2, { name: "Renamed" }),
      0,
    ],
    ["another status", [status("2", DAY_1)], status("3", DAY_2), 1],
    ["a removed status", [status("2", DAY_1)], status(null, DAY_2), 1],
    ["an older status", [status("2", DAY_2)], status("3", DAY_1), 0],
    [
      "the latest status, though an older one was stored after it",
      [status("2", DAY_2), status("3", DAY_1, { inferred: false })],
      status("2", DAY_3),
      0,
    ],
    [
      "the status of an older fact stored after the latest one",
      [status("2", DAY_2), status("3", DAY_1, { inferred: false })],
      status("3", DAY_3),
      1,
    ],
    [
      "a known status that was not inferred",
      [status("2", DAY_2)],
      status("2", DAY_1, { inferred: false }),
      1,
    ],
  ])("observes %s", (_, before, observed, recorded) => {
    const first = timeline();
    for (const fact of before) first.observe(fact);
    const events = [...first.peekDomainEvents()];
    expect(events).toHaveLength(before.length);
    const again = timeline();
    again.rehydrate(events);

    first.observe(observed);
    again.observe(observed);

    expect(first.peekDomainEvents()).toHaveLength(before.length + recorded);
    expect(again.peekDomainEvents()).toHaveLength(recorded);
  });

  it("rejects a fact of another subject", () => {
    const aggregate = timeline();

    expect(() =>
      aggregate.observe({
        ...labeled("bug"),
        subject: { ...subject, id: "8" },
      }),
    ).toThrow("42/issue/8");
    expect(aggregate.peekDomainEvents()).toHaveLength(0);
    expect(aggregate.version).toBe(0);
  });
});
