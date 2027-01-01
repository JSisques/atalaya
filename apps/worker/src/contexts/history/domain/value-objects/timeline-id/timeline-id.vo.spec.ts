import { InvalidStringException } from "@jsisques/ddd-kit/domain";
import { describe, expect, it } from "vitest";
import { TimelineIdValueObject } from "./timeline-id.vo";

describe("TimelineIdValueObject", () => {
  it.each([
    ["issue", "7", "42/issue/7"],
    ["pull-request", "7", "42/pull-request/7"],
    ["commit", "abc123", "42/commit/abc123"],
    ["release", "99", "42/release/99"],
    ["tag", "release/v1", "42/tag/release/v1"],
  ] as const)("builds the id of a %s", (type, id, expected) => {
    expect(
      TimelineIdValueObject.of({ repositoryId: "42", type, id }).value,
    ).toBe(expected);
  });

  it.each(["", "42", "42/issue/", "/issue/7", "42/branch/main"])(
    "rejects %j",
    (value) => {
      expect(() => new TimelineIdValueObject(value)).toThrow(
        InvalidStringException,
      );
    },
  );
});
