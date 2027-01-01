import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";
import { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import { TrackedRepositoryActiveValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-active/tracked-repository-active.vo";
import { TrackedRepositoryActivatedEvent } from "@/contexts/repositories/domain/events/tracked-repository-activated/tracked-repository-activated.event";
import { TrackedRepositoryDeactivatedEvent } from "@/contexts/repositories/domain/events/tracked-repository-deactivated/tracked-repository-deactivated.event";
import { TrackedRepositoryBuilder } from "@/contexts/repositories/domain/builders/tracked-repository/tracked-repository.builder";

const primitives = {
  id: "01920000-0000-7000-8000-000000000001",
  externalId: "42",
  active: false,
  createdAt: "2026-01-02T03:04:05.000Z",
};

const build = (active: boolean) =>
  new TrackedRepositoryBuilder()
    .withId(new TrackedRepositoryIdValueObject(primitives.id))
    .withExternalId(
      new TrackedRepositoryExternalIdValueObject(primitives.externalId),
    )
    .withActive(new TrackedRepositoryActiveValueObject(active))
    .withCreatedAt(new DateValueObject(new Date(primitives.createdAt)))
    .withVersion(3)
    .build();
const now = new Date("2026-02-03T04:05:06.000Z");

describe("TrackedRepositoryAggregate", () => {
  beforeAll(() => void vi.useFakeTimers({ now }));
  afterAll(() => void vi.useRealTimers());

  it.each([
    ["activate", false, TrackedRepositoryActivatedEvent],
    ["deactivate", true, TrackedRepositoryDeactivatedEvent],
  ] as const)("records the event when it %ss", (method, active, event) => {
    const repository = build(active);
    repository[method]();

    const data = { ...primitives, active: !active };
    expect(repository.toPrimitives()).toEqual(data);
    const [recorded, ...others] = repository.peekDomainEvents();
    expect(others).toEqual([]);
    expect(recorded).toBeInstanceOf(event);
    expect(recorded).toMatchObject({
      data,
      aggregateId: primitives.id,
      aggregateType: "TrackedRepositoryAggregate",
      aggregateVersion: 4,
      occurredAt: now,
    });
  });

  it.each([
    ["activate", true],
    ["deactivate", false],
  ] as const)("records nothing when %s changes nothing", (method, active) => {
    const repository = build(active);
    repository[method]();

    expect(repository.active.value).toBe(active);
    expect(repository.peekDomainEvents()).toEqual([]);
  });
});
