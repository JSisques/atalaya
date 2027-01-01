import { describe, expect, it } from "vitest";
import { InvalidNumberException } from "@jsisques/ddd-kit/domain";
import { TrackedRepositoryIdValueObject } from "./tracked-repository-id.vo";

describe("TrackedRepositoryIdValueObject", () => {
  it.each([1, Number.MAX_SAFE_INTEGER])("takes the id %s", (id) => {
    expect(new TrackedRepositoryIdValueObject(id).value).toBe(id);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    "rejects the id %s",
    (id) => {
      expect(() => new TrackedRepositoryIdValueObject(id)).toThrow(
        InvalidNumberException,
      );
    },
  );
});
