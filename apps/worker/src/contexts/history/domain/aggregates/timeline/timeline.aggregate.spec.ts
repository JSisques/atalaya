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
