import type { ICommandHandler } from "@jsisques/ddd-kit/application";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import {
  TRACKED_REPOSITORY_WRITE_REPOSITORY_TOKEN,
  type ITrackedRepositoryWriteRepository,
} from "@/contexts/repositories/domain/repositories/tracked-repository-write/tracked-repository-write.repository";
import { TrackedRepositoryDeactivateCommand } from "./tracked-repository-deactivate.command";
import type { ITrackedRepositoryDeactivateResult } from "./tracked-repository-deactivate.result";

@CommandHandler(TrackedRepositoryDeactivateCommand)
export class TrackedRepositoryDeactivateHandler implements ICommandHandler<TrackedRepositoryDeactivateCommand> {
  constructor(
    @Inject(TRACKED_REPOSITORY_WRITE_REPOSITORY_TOKEN)
    private readonly repositories: ITrackedRepositoryWriteRepository,
  ) {}

  async execute({
    trackedRepositoryId,
  }: TrackedRepositoryDeactivateCommand): Promise<ITrackedRepositoryDeactivateResult> {
    const repository = await this.repositories.findById(trackedRepositoryId);
    if (repository?.active.value) {
      repository.deactivate();
      await this.repositories.save(repository);
    }
    return { id: trackedRepositoryId.value };
  }
}
