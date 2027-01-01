import type { ICommandHandler } from "@jsisques/ddd-kit/application";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import {
  TIMELINE_PROJECTION_WRITE_REPOSITORY_TOKEN,
  type ITimelineProjectionWriteRepository,
} from "@/contexts/history/domain/repositories/timeline-projection-write/timeline-projection-write.repository";
import { TimelineProjectCommand } from "./timeline-project.command";
import type { ITimelineProjectResult } from "./timeline-project.result";

@CommandHandler(TimelineProjectCommand)
export class TimelineProjectHandler implements ICommandHandler<TimelineProjectCommand> {
  constructor(
    @Inject(TIMELINE_PROJECTION_WRITE_REPOSITORY_TOKEN)
    private readonly projections: ITimelineProjectionWriteRepository,
  ) {}

  async execute(): Promise<ITimelineProjectResult> {
    await this.projections.catchUp();
    return { id: null };
  }
}
