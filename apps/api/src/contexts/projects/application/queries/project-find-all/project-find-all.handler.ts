import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import type { IQueryHandler } from "@jsisques/ddd-kit/application";
import { QueryHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import {
  REPOSITORY_CATALOG_PORT_TOKEN,
  type IRepositoryCatalogPort,
} from "@/contexts/projects/application/ports/repository-catalog/repository-catalog.port";
import {
  PROJECT_READ_REPOSITORY_TOKEN,
  type IProjectReadRepository,
} from "@/contexts/projects/domain/repositories/project-read/project-read.repository";
import { ProjectViewModel } from "@/contexts/projects/domain/view-models/project/project.view-model";
import { ProjectFindAllQuery } from "./project-find-all.query";

/** Every active repository, in a single page, by name. */
@QueryHandler(ProjectFindAllQuery)
export class ProjectFindAllHandler implements IQueryHandler<ProjectFindAllQuery> {
  constructor(
    @Inject(PROJECT_READ_REPOSITORY_TOKEN)
    private readonly projects: IProjectReadRepository,
    @Inject(REPOSITORY_CATALOG_PORT_TOKEN)
    private readonly catalog: IRepositoryCatalogPort,
  ) {}

  async execute(): Promise<PaginatedResult<ProjectViewModel>> {
    const [repositories, releases, tags] = await Promise.all([
      this.catalog.findAll(),
      this.projects.findReleases(),
      this.projects.findTags(),
    ]);
    const items = repositories
      .filter(({ active }) => active)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(
        ({ id, name, url }) =>
          new ProjectViewModel({
            id,
            name,
            url,
            releases: releases.filter((release) => release.repositoryId === id),
            tags: tags.filter((tag) => tag.repositoryId === id),
          }),
      );
    return new PaginatedResult(items, items.length, 1, items.length);
  }
}
