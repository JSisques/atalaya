import { FieldIsRequiredException } from "@jsisques/ddd-kit/domain";
import { describe, expect, it } from "vitest";
import { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";
import { TimelineBuilder } from "./timeline.builder";

const id = new TimelineIdValueObject("42/issue/7");

describe("TimelineBuilder", () => {
  it("builds an empty timeline with its id", () => {
    const timeline = new TimelineBuilder().withId(id).build();

    expect(timeline).toMatchObject({ id, version: 0 });
    expect(timeline.peekDomainEvents()).toEqual([]);
  });

  it("does not build a timeline without its id", () => {
    expect(() => new TimelineBuilder().build()).toThrow(
      FieldIsRequiredException,
    );
  });
});
