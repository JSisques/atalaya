import { describe, expect, it } from "vitest";
import { RepositoryImportCursorValueObject } from "./repository-import-cursor.vo";

describe("RepositoryImportCursorValueObject", () => {
  it("rejects an empty cursor", () => {
    expect(() => new RepositoryImportCursorValueObject("")).toThrow();
  });
});
