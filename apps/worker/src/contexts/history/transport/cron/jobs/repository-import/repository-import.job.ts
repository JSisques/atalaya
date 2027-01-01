import type { ICommandBus, IJobHandler } from "@jsisques/ddd-kit/application";
import { COMMAND_BUS } from "@jsisques/nestjs-kit/cqrs";
import { QueueJob } from "@jsisques/nestjs-kit/jobs";
import { Inject, Injectable } from "@nestjs/common";
import { RepositoryImportAdvanceCommand } from "@/contexts/history/application/commands/repository-import-advance/repository-import-advance.command";

/** SIGTERM gives a running job one minute, and a page takes some of it. */
const BUDGET_MS = 40_000;

@QueueJob({ queue: "repository-import", schedule: { pattern: "* * * * *" } })
@Injectable()
export class RepositoryImportJob implements IJobHandler {
  constructor(@Inject(COMMAND_BUS) private readonly commands: ICommandBus) {}

  async run(): Promise<void> {
    const deadline = Date.now() + BUDGET_MS;
    let id: string | null;
    do {
      ({ id } = await this.commands.dispatch(
        new RepositoryImportAdvanceCommand(),
      ));
    } while (id && Date.now() < deadline);
  }
}
