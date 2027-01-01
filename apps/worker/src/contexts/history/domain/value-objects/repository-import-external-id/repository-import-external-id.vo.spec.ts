import { describe, expect, it } from "vitest";
import { RepositoryImportExternalIdValueObject } from "./repository-import-external-id.vo";

describe("RepositoryImportExternalIdValueObject", () => {
  it("takes an id that fits its column", () => {
    expect(new RepositoryImportExternalIdValueObject("42").value).toBe("42");
    expect(() => new RepositoryImportExternalIdValueObject("")).toThrow();
    expect(
      () => new RepositoryImportExternalIdValueObject("1".repeat(256)),
    ).toThrow();
  });
});
