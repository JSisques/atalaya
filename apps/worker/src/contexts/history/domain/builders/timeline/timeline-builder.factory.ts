import type { IBuilderFactory } from "@jsisques/ddd-kit/domain";
import { TimelineBuilder } from "./timeline.builder";

export const TIMELINE_BUILDER_FACTORY_TOKEN = Symbol(
  "TIMELINE_BUILDER_FACTORY_TOKEN",
);

export type ITimelineBuilderFactory = IBuilderFactory<TimelineBuilder>;

export class TimelineBuilderFactory implements ITimelineBuilderFactory {
  create(): TimelineBuilder {
    return new TimelineBuilder();
  }
}
