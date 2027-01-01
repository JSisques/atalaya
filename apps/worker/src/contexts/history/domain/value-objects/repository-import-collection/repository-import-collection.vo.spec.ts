import { describe, expect, it } from "vitest";
import { RepositoryImportCollectionValueObject } from "./repository-import-collection.vo";

describe("RepositoryImportCollectionValueObject", () => {
  it("takes only a collection of the import", () => {
    expect(new RepositoryImportCollectionValueObject("tags").value).toBe(
      "tags",
    );
    expect(
      () => new RepositoryImportCollectionValueObject("forks" as "tags"),
    ).toThrow();
  });
});
