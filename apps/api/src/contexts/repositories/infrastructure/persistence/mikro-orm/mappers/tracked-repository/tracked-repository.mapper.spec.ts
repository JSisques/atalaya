import { describe, expect, it } from "vitest";
import { TrackedRepositoryBuilderFactory } from "@/contexts/repositories/domain/builders/tracked-repository/tracked-repository-builder.factory";
import { TrackedRepositoryMapper } from "./tracked-repository.mapper";

const row = {
  id: "01920000-0000-7000-8000-000000000001",
  externalId: "42",
  active: true,
  createdAt: new Date(0),
  version: 2,
};

describe("TrackedRepositoryMapper", () => {
  const mapper = new TrackedRepositoryMapper(
    new TrackedRepositoryBuilderFactory(),
  );

  it("reads a row into the aggregate and back", () => {
    const repository = mapper.toDomain(row);

    expect(repository.version).toBe(2);
    expect(repository.peekDomainEvents()).toEqual([]);
    expect(mapper.toPersistence(repository)).toEqual(row);
  });

  it("reads a row into the view model", () => {
    expect({ ...mapper.toViewModel(row) }).toEqual(row);
  });
});
