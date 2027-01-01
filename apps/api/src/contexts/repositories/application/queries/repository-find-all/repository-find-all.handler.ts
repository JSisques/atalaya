import { Criteria, PaginatedResult } from "@jsisques/ddd-kit/domain";
import type { IQueryHandler } from "@jsisques/ddd-kit/application";
import { QueryHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import {
  GITHUB_INSTALLATION_PORT_TOKEN,
  type IGithubInstallationPort,
} from "@/contexts/repositories/application/ports/github-installation/github-installation.port";
import {
  TRACKED_REPOSITORY_READ_REPOSITORY_TOKEN,
  type ITrackedRepositoryReadRepository,
} from "@/contexts/repositories/domain/repositories/tracked-repository-read/tracked-repository-read.repository";
import { RepositoryViewModel } from "@/contexts/repositories/domain/view-models/repository/repository.view-model";
import { RepositoryFindAllQuery } from "./repository-find-all.query";

/** The whole list of the installation, newest push first, in a single page. */
@QueryHandler(RepositoryFindAllQuery)
export class RepositoryFindAllHandler implements IQueryHandler<RepositoryFindAllQuery> {
  constructor(
    @Inject(GITHUB_INSTALLATION_PORT_TOKEN)
    private readonly installation: IGithubInstallationPort,
    @Inject(TRACKED_REPOSITORY_READ_REPOSITORY_TOKEN)
    private readonly tracked: ITrackedRepositoryReadRepository,
  ) {}

  async execute(): Promise<PaginatedResult<RepositoryViewModel>> {
    const seen = await this.installation.findRepositories();
    const activated = await this.tracked.findByCriteria(
      new Criteria({
        filters: [{ field: "active", operator: "eq", value: true }],
      }),
    );
    const active = new Set(activated.items.map(({ externalId }) => externalId));
    const items = seen
      .map(
        (repository) =>
          new RepositoryViewModel({
            ...repository,
            pushedAt: repository.pushedAt
              ? new Date(repository.pushedAt)
              : null,
            active: active.has(repository.id),
          }),
      )
      .sort(
        (a, b) => (b.pushedAt?.getTime() ?? 0) - (a.pushedAt?.getTime() ?? 0),
      );
    return new PaginatedResult(items, items.length, 1, items.length);
  }
}
