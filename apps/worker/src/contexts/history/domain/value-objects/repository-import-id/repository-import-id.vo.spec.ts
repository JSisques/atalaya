import { describe, expect, it } from "vitest";
import { RepositoryImportIdValueObject } from "./repository-import-id.vo";

describe("RepositoryImportIdValueObject", () => {
  it("generates a new id each time and rejects what is not a UUID", () => {
    expect(RepositoryImportIdValueObject.generate().value).not.toBe(
      RepositoryImportIdValueObject.generate().value,
    );
    expect(() => new RepositoryImportIdValueObject("42")).toThrow();
  });
});
