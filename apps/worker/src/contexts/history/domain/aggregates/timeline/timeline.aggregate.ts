import {
  type DomainEvent,
  EventSourcedAggregateRoot,
} from "@jsisques/ddd-kit/domain";
import { FactObservedEvent } from "@/contexts/history/domain/events/fact-observed/fact-observed.event";
import type { IGithubFact } from "@/contexts/history/domain/interfaces/github-fact/github-fact.interface";
import type { IFactObservedPrimitives } from "@/contexts/history/domain/primitives/fact-observed/fact-observed.primitives";
import { FactKeyValueObject } from "@/contexts/history/domain/value-objects/fact-key/fact-key.vo";
import { TimelineIdValueObject } from "@/contexts/history/domain/value-objects/timeline-id/timeline-id.vo";

export interface ITimelineProps {
  id: TimelineIdValueObject;
}

/** What happened to one subject of GitHub, each fact once. */
export class TimelineAggregate extends EventSourcedAggregateRoot<TimelineIdValueObject> {
  private readonly keys = new Set<string>();
  private readonly observed: (IGithubFact & IFactObservedPrimitives)[] = [];
  /** The one of the latest status fact: facts arrive out of order. */
  private status?: { id: string | null; at: number };

  /** Only `TimelineBuilder` calls it. */
  constructor(props: ITimelineProps) {
    super(props.id);
  }

  /** In the order in which they were stored. */
  get facts(): readonly (IGithubFact & IFactObservedPrimitives)[] {
    return this.observed;
  }

  /**
   * Records nothing when it already has the fact, or when an inferred status is
   * not a change.
   */
  observe(fact: IGithubFact): void {
    const id = TimelineIdValueObject.of(fact.subject);
    if (!id.equals(this.id)) {
      throw new Error(
        `A fact of ${id.value} does not belong to the timeline ${this.id.value}`,
      );
    }
    const key = FactKeyValueObject.of(fact).value;
    if (this.keys.has(key) || this.isNoChange(fact)) return;
    this.apply(FactObservedEvent, { ...fact, key });
  }

  protected handleChange(event: DomainEvent): void {
    const { data } = event as FactObservedEvent;
    this.keys.add(data.key);
    this.observed.push(data);
    if (data.kind !== "status-changed") return;
    const at = Date.parse(data.happenedAt);
    if (!this.status || at >= this.status.at) {
      this.status = { id: data.details.status?.id ?? null, at };
    }
  }

  private isNoChange(fact: IGithubFact): boolean {
    if (fact.kind !== "status-changed" || !fact.details.inferred) return false;
    return (
      (fact.details.status?.id ?? null) === (this.status?.id ?? null) ||
      (this.status !== undefined &&
        this.status.at > Date.parse(fact.happenedAt))
    );
  }
}
