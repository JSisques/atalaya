import type { EventFactories } from "@jsisques/nestjs-kit/mikro-orm";
import { FactObservedEvent } from "@/contexts/history/domain/events/fact-observed/fact-observed.event";

/** How the event store builds the events of a timeline again. */
export const TIMELINE_EVENT_FACTORIES: EventFactories = {
  [FactObservedEvent.EVENT_NAME]: ({ data, ...metadata }) =>
    new FactObservedEvent(metadata, data as FactObservedEvent["data"]),
};
