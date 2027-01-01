import { describe, expect, it } from "vitest";
import { InvalidStringException } from "@jsisques/ddd-kit/domain";
import { TrackedRepositoryExternalIdValueObject } from "./tracked-repository-external-id.vo";

describe("TrackedRepositoryExternalIdValueObject", () => {
  it.each(["42", "R_kgDOsample", "a".repeat(255)])("accepts %j", (value) => {
    expect(new TrackedRepositoryExternalIdValueObject(value).value).toBe(value);
  });

  it.each(["", " ", "a\0", "a".repeat(256)])("rejects %j", (value) => {
    expect(() => new TrackedRepositoryExternalIdValueObject(value)).toThrow(
      InvalidStringException,
    );
  });
});
