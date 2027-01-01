import { describe, expect, it } from "vitest";
import { InvalidUuidException } from "@jsisques/ddd-kit/domain";
import { TrackedRepositoryIdValueObject } from "./tracked-repository-id.vo";

describe("TrackedRepositoryIdValueObject", () => {
  it("accepts a UUID and rejects anything else", () => {
    const value = "01920000-0000-7000-8000-000000000001";

    expect(new TrackedRepositoryIdValueObject(value).value).toBe(value);
    expect(() => new TrackedRepositoryIdValueObject("1")).toThrow(
      InvalidUuidException,
    );
  });

  it("generates a different id each time", () => {
    const id = TrackedRepositoryIdValueObject.generate();

    expect(id).toBeInstanceOf(TrackedRepositoryIdValueObject);
    expect(id.equals(TrackedRepositoryIdValueObject.generate())).toBe(false);
  });
});
