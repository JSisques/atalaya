import type { IEventStore } from "@jsisques/ddd-kit/domain";
import { EventSourcedRepository } from "@jsisques/ddd-kit/infrastructure";
import { EVENT_STORE } from "@jsisques/nestjs-kit/mikro-orm";
import { Inject, Injectable } from "@nestjs/common";
import { TimelineAggregate } from "@/contexts/history/domain/aggregates/timeline/timeline.aggregate";
import { TimelineBuilderFactory } from "@/contexts/history/domain/builders/timeline/timeline-builder.factory";
import type { ITimelineWriteRepository } from "@/contexts/history/domain/repositories/timeline-write/timeline-write.repository";
import type { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";

@Injectable()
export class TimelineWriteMikroOrmRepository
  extends EventSourcedRepository<TimelineIdValueObject, TimelineAggregate>
  implements ITimelineWriteRepository
{
  constructor(
    @Inject(EVENT_STORE) eventStore: IEventStore,
    builders: TimelineBuilderFactory,
  ) {
    super({
      // Part of the name of every stored stream: it cannot change.
      aggregateType: "timeline",
      eventStore,
      create: (id) => builders.create().withId(id).build(),
    });
  }
}
