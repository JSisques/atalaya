import { Command } from "@jsisques/ddd-kit/application";
import type { ITimelineProjectResult } from "./timeline-project.result";

/** Brings the projections up to date with the event log. */
export class TimelineProjectCommand extends Command<ITimelineProjectResult> {}
