import { describe, expect, it } from "vitest";
import {
  DateValueObject,
  FieldIsRequiredException,
} from "@jsisques/ddd-kit/domain";
import { TrackedRepositoryExternalIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-external-id/tracked-repository-external-id.vo";
import { TrackedRepositoryIdValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-id/tracked-repository-id.vo";
import { TrackedRepositoryActiveValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-active/tracked-repository-active.vo";
import { TrackedRepositoryBuilder } from "./tracked-repository.builder";

const id = new TrackedRepositoryIdValueObject(
  "01920000-0000-7000-8000-000000000001",
);
const externalId = new TrackedRepositoryExternalIdValueObject("42");
const active = new TrackedRepositoryActiveValueObject(true);
const createdAt = new DateValueObject(new Date("2026-01-02T03:04:05.000Z"));

describe("TrackedRepositoryBuilder", () => {
  it("builds a stored tracked repository with its id and version, and no event", () => {
    const repository = new TrackedRepositoryBuilder()
      .withId(id)
      .withExternalId(externalId)
      .withActive(active)
      .withCreatedAt(createdAt)
      .withVersion(3)
      .build();

    expect(repository).toMatchObject({
      id,
      externalId,
      active,
      createdAt,
      version: 3,
    });
    expect(repository.peekDomainEvents()).toEqual([]);
  });

  it("gives a new tracked repository version 0", () => {
    const repository = new TrackedRepositoryBuilder()
      .withId(id)
      .withExternalId(externalId)
      .withActive(active)
      .withCreatedAt(createdAt)
      .build();

    expect(repository.version).toBe(0);
  });

  it("generates an id for a new one", () => {
    const repository = new TrackedRepositoryBuilder()
      .withExternalId(externalId)
      .withActive(active)
      .withCreatedAt(createdAt)
      .build();

    expect(repository.id).toBeInstanceOf(TrackedRepositoryIdValueObject);
  });

  it.each([
    [
      "externalId",
      new TrackedRepositoryBuilder()
        .withActive(active)
        .withCreatedAt(createdAt),
    ],
    [
      "active",
      new TrackedRepositoryBuilder()
        .withExternalId(externalId)
        .withCreatedAt(createdAt),
    ],
    [
      "createdAt",
      new TrackedRepositoryBuilder()
        .withExternalId(externalId)
        .withActive(active),
    ],
  ])("does not build a tracked repository without its %s", (field, builder) => {
    expect(() => builder.build()).toThrow(FieldIsRequiredException);
    expect(() => builder.build()).toThrow(field);
  });
});
