import { Builder } from "@jsisques/ddd-kit/domain";
import { TimelineAggregate } from "@/contexts/history/domain/aggregates/timeline/timeline.aggregate";
import type { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";

/** Builds an empty timeline: its facts come from its events. */
export class TimelineBuilder extends Builder<TimelineAggregate> {
  private id?: TimelineIdValueObject;

  withId(id: TimelineIdValueObject): this {
    this.id = id;
    return this;
  }

  build(): TimelineAggregate {
    this.validate();
    return new TimelineAggregate({ id: this.id! });
  }

  protected requiredFields(): Readonly<Record<string, unknown>> {
    return { id: this.id };
  }
}
