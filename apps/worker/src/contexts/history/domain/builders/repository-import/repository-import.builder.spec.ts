import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { describe, expect, it } from "vitest";
import { RepositoryImportCollectionValueObject } from "@/contexts/history/domain/value-objects/repository-import-collection/repository-import-collection.vo";
import { RepositoryImportExternalIdValueObject } from "@/contexts/history/domain/value-objects/repository-import-external-id/repository-import-external-id.vo";
import { RepositoryImportBuilder } from "./repository-import.builder";

describe("RepositoryImportBuilder", () => {
  const builder = () =>
    new RepositoryImportBuilder()
      .withExternalId(new RepositoryImportExternalIdValueObject("42"))
      .withCollection(new RepositoryImportCollectionValueObject("issues"));

  it("builds a new import at its first page", () => {
    const built = builder()
      .withCreatedAt(new DateValueObject(new Date(0)))
      .build();

    expect(built.toPrimitives()).toMatchObject({
      cursor: null,
      postponedUntil: null,
      completedAt: null,
    });
    expect(built.version).toBe(0);
  });

  it("needs the date of creation", () => {
    expect(() => builder().build()).toThrow("createdAt");
  });
});
