import type { ICommandBus, IJobHandler } from "@jsisques/ddd-kit/application";
import { COMMAND_BUS } from "@jsisques/nestjs-kit/cqrs";
import { QueueJob } from "@jsisques/nestjs-kit/jobs";
import { Inject, Injectable } from "@nestjs/common";
import { TimelineProjectCommand } from "@/contexts/history/application/commands/timeline-project/timeline-project.command";

@QueueJob({ queue: "timeline-projection", schedule: { pattern: "* * * * *" } })
@Injectable()
export class TimelineProjectionJob implements IJobHandler {
  constructor(@Inject(COMMAND_BUS) private readonly commands: ICommandBus) {}

  async run(): Promise<void> {
    await this.commands.dispatch(new TimelineProjectCommand());
  }
}
