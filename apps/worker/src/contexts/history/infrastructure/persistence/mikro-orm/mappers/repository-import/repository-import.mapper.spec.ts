import { describe, expect, it } from "vitest";
import { RepositoryImportBuilderFactory } from "@/contexts/history/domain/builders/repository-import/repository-import-builder.factory";
import { RepositoryImportMapper } from "./repository-import.mapper";

const record = {
  id: "01920000-0000-7000-8000-000000000001",
  externalId: "42",
  collection: "commits",
  cursor: "abc",
  postponedUntil: new Date("2026-01-02T00:00:00Z"),
  completedAt: null,
  createdAt: new Date(0),
  version: 3,
};

describe("RepositoryImportMapper", () => {
  const mapper = new RepositoryImportMapper(
    new RepositoryImportBuilderFactory(),
  );

  it.each([
    record,
    { ...record, cursor: null, postponedUntil: null, completedAt: new Date(1) },
  ])("keeps every field of a record", (stored) => {
    expect(mapper.toPersistence(mapper.toDomain(stored))).toEqual(stored);
  });
});
