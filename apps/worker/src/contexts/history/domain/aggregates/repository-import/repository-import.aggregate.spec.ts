import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { describe, expect, it } from "vitest";
import { RepositoryImportBuilderFactory } from "@/contexts/history/domain/builders/repository-import/repository-import-builder.factory";
import { RepositoryImportCollectionValueObject } from "@/contexts/history/domain/value-objects/repository-import-collection/repository-import-collection.vo";
import { RepositoryImportCursorValueObject } from "@/contexts/history/domain/value-objects/repository-import-cursor/repository-import-cursor.vo";
import { RepositoryImportExternalIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-external-id/repository-import-external-id.vo";

const at = (value: string) => new DateValueObject(new Date(value));
const now = at("2026-01-02T00:00:00Z");
const cursor = (value: string) => new RepositoryImportCursorValueObject(value);

const repositoryImport = (collection: "issues" | "tags" = "issues") =>
  new RepositoryImportBuilderFactory()
    .create()
    .withExternalId(new RepositoryImportExternalIdValueObject("42"))
    .withCollection(new RepositoryImportCollectionValueObject(collection))
    .withCreatedAt(at("2026-01-01T00:00:00Z"))
    .build();

describe("RepositoryImportAggregate", () => {
  it("moves to the next page of the collection", () => {
    const aggregate = repositoryImport();

    aggregate.advance(cursor("page-2"), now);

    expect(aggregate.toPrimitives()).toMatchObject({
      collection: "issues",
      cursor: "page-2",
      completedAt: null,
    });
  });

  it("moves to the first page of the next collection after the last page", () => {
    const aggregate = repositoryImport();
    aggregate.advance(cursor("page-2"), now);

    aggregate.advance(null, now);

    expect(aggregate.toPrimitives()).toMatchObject({
      collection: "pull-requests",
      cursor: null,
      completedAt: null,
    });
  });

  it("is completed after the last page of the last collection", () => {
    const aggregate = repositoryImport("tags");

    aggregate.advance(null, now);

    expect(aggregate.toPrimitives()).toMatchObject({
      collection: "tags",
      cursor: null,
      completedAt: "2026-01-02T00:00:00.000Z",
    });
  });

  it("is postponed until it advances again", () => {
    const aggregate = repositoryImport();

    aggregate.postpone(at("2026-01-02T01:00:00Z"));
    expect(aggregate.toPrimitives().postponedUntil).toBe(
      "2026-01-02T01:00:00.000Z",
    );
    aggregate.advance(null, now);

    expect(aggregate.toPrimitives().postponedUntil).toBeNull();
  });

  it("restarts from the first page of the first collection", () => {
    const aggregate = repositoryImport("tags");
    aggregate.advance(null, now);
    aggregate.advance(cursor("page-2"), now);
    aggregate.postpone(at("2026-01-02T01:00:00Z"));

    aggregate.restart();

    expect(aggregate.toPrimitives()).toMatchObject({
      collection: "issues",
      cursor: null,
      completedAt: null,
      postponedUntil: null,
      createdAt: "2026-01-01T00:00:00.000Z",
    });
  });
});
