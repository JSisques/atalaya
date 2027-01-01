import { DateValueObject } from "@jsisques/ddd-kit/domain";
import type { IClock, ICommandHandler } from "@jsisques/ddd-kit/application";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import {
  TRACKED_REPOSITORY_BUILDER_FACTORY_TOKEN,
  type ITrackedRepositoryBuilderFactory,
} from "@/contexts/repositories/domain/builders/tracked-repository/tracked-repository-builder.factory";
import { RepositoryNotFoundException } from "@/contexts/repositories/domain/exceptions/repository-not-found/repository-not-found.exception";
import {
  INSTALLATION_REPOSITORY_TOKEN,
  type IInstallationRepository,
} from "@/contexts/repositories/domain/repositories/installation/installation.repository";
import {
  TRACKED_REPOSITORY_WRITE_REPOSITORY_TOKEN,
  type ITrackedRepositoryWriteRepository,
} from "@/contexts/repositories/domain/repositories/tracked-repository-write/tracked-repository-write.repository";
import { TrackedRepositoryActiveValueObject } from "@/contexts/repositories/domain/value-objects/tracked-repository-active/tracked-repository-active.vo";
import { TrackedRepositoryActivateCommand } from "./tracked-repository-activate.command";
import type { ITrackedRepositoryActivateResult } from "./tracked-repository-activate.result";

@CommandHandler(TrackedRepositoryActivateCommand)
export class TrackedRepositoryActivateHandler implements ICommandHandler<TrackedRepositoryActivateCommand> {
  constructor(
    @Inject(TRACKED_REPOSITORY_WRITE_REPOSITORY_TOKEN)
    private readonly repositories: ITrackedRepositoryWriteRepository,
    @Inject(INSTALLATION_REPOSITORY_TOKEN)
    private readonly installation: IInstallationRepository,
    @Inject(TRACKED_REPOSITORY_BUILDER_FACTORY_TOKEN)
    private readonly builders: ITrackedRepositoryBuilderFactory,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute({
    trackedRepositoryId,
  }: TrackedRepositoryActivateCommand): Promise<ITrackedRepositoryActivateResult> {
    const id = trackedRepositoryId.value;
    // The list, not `GET /repositories/{id}`, which also answers for public
    // repositories outside the installation.
    const seen = await this.installation.findAll();
    if (!seen.some((repository) => repository.id === id)) {
      throw new RepositoryNotFoundException({ id });
    }
    const repository =
      (await this.repositories.findById(trackedRepositoryId)) ??
      this.builders
        .create()
        .withId(trackedRepositoryId)
        .withActive(new TrackedRepositoryActiveValueObject(false))
        .withCreatedAt(new DateValueObject(this.clock.now()))
        .build();
    if (!repository.active.value) {
      repository.activate();
      await this.repositories.save(repository);
    }
    return { id };
  }
}
