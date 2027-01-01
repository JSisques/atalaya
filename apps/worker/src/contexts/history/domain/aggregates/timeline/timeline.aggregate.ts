import {
  type DomainEvent,
  EventSourcedAggregateRoot,
} from "@jsisques/ddd-kit/domain";
import { FactObservedEvent } from "@/contexts/history/domain/events/fact-observed/fact-observed.event";
import type { IGithubFact } from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import { FactKeyValueObject } from "@/contexts/history/domain/value-objects/fact-key/fact-key.vo";
import { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";

export interface ITimelineProps {
  id: TimelineIdValueObject;
}

/** What happened to one subject of GitHub, each fact once. */
export class TimelineAggregate extends EventSourcedAggregateRoot<TimelineIdValueObject> {
  private readonly keys = new Set<string>();

  /** Only `TimelineBuilder` calls it. */
  constructor(props: ITimelineProps) {
    super(props.id);
  }

  /** Records nothing when it already has the fact. */
  observe(fact: IGithubFact): void {
    const id = TimelineIdValueObject.of(fact.subject);
    if (!id.equals(this.id)) {
      throw new Error(
        `A fact of ${id.value} does not belong to the timeline ${this.id.value}`,
      );
    }
    const key = FactKeyValueObject.of(fact).value;
    if (this.keys.has(key)) return;
    this.apply(FactObservedEvent, { ...fact, key });
  }

  protected handleChange(event: DomainEvent): void {
    this.keys.add((event as FactObservedEvent).data.key);
  }
}
