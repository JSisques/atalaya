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
  GITHUB_INSTALLATION_PORT_TOKEN,
  type IGithubInstallationPort,
} from "@/contexts/repositories/application/ports/github-installation/github-installation.port";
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
    private readonly repository: ITrackedRepositoryWriteRepository,
    @Inject(GITHUB_INSTALLATION_PORT_TOKEN)
    private readonly installation: IGithubInstallationPort,
    @Inject(TRACKED_REPOSITORY_BUILDER_FACTORY_TOKEN)
    private readonly builder: ITrackedRepositoryBuilderFactory,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute({
    externalId,
  }: TrackedRepositoryActivateCommand): Promise<ITrackedRepositoryActivateResult> {
    const id = externalId.value;
    // Only what the App was given can be activated. GitHub answers
    // `GET /repositories/{id}` for any public repository, also of other people,
    // so it does not prove that. The list of the installation does.
    const seen = await this.installation.findRepositories();
    if (!seen.some((repository) => repository.id === id)) {
      throw new RepositoryNotFoundException({ id });
    }
    const trackedRepository =
      (await this.repository.findByExternalId(externalId)) ??
      this.builder
        .create()
        .withExternalId(externalId)
        .withActive(new TrackedRepositoryActiveValueObject(false))
        .withCreatedAt(new DateValueObject(this.clock.now()))
        .build();
    if (!trackedRepository.active.value) {
      trackedRepository.activate();
      await this.repository.save(trackedRepository);
    }
    return { id: trackedRepository.id.value };
  }
}
