import type { IWriteRepository } from "@jsisques/ddd-kit/domain";
import type { TimelineAggregate } from "@/contexts/history/domain/aggregates/timeline/timeline.aggregate";
import type { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";

export const TIMELINE_WRITE_REPOSITORY_TOKEN = Symbol(
  "TIMELINE_WRITE_REPOSITORY_TOKEN",
);

/** A timeline is a stream of events: it is never deleted. */
export type ITimelineWriteRepository = Omit<
  IWriteRepository<TimelineIdValueObject, TimelineAggregate>,
  "delete"
>;
