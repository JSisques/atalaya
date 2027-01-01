import { describe, expect, it } from "vitest";
import { InvalidBooleanException } from "@jsisques/ddd-kit/domain";
import { TrackedRepositoryActiveValueObject } from "./tracked-repository-active.vo";

describe("TrackedRepositoryActiveValueObject", () => {
  it.each([true, false])("accepts %j", (value) => {
    expect(new TrackedRepositoryActiveValueObject(value).value).toBe(value);
  });

  it.each(["true" as never])("rejects %j", (value) => {
    expect(() => new TrackedRepositoryActiveValueObject(value)).toThrow(
      InvalidBooleanException,
    );
  });
});
