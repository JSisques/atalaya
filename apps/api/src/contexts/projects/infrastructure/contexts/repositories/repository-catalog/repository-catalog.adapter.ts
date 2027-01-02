import type { IQueryBus } from "@jsisques/ddd-kit/application";
import { QUERY_BUS } from "@jsisques/nestjs-kit/cqrs";
import { Inject, Injectable } from "@nestjs/common";
import type { IRepositoryCatalogPort } from "@/contexts/projects/application/ports/repository-catalog/repository-catalog.port";
import type { IProjectRepository } from "@/contexts/projects/domain/interfaces/project-repository/project-repository.interface";
import { RepositoryFindAllQuery } from "@/contexts/repositories/application/queries/repository-find-all/repository-find-all.query";

/** Asks the `repositories` context, which reads them from GitHub. */
@Injectable()
export class RepositoryCatalogAdapter implements IRepositoryCatalogPort {
  constructor(@Inject(QUERY_BUS) private readonly queryBus: IQueryBus) {}

  async findAll(): Promise<IProjectRepository[]> {
    const { items } = await this.queryBus.ask(new RepositoryFindAllQuery());
    return items.map(({ id, name, url, active }) => ({
      id,
      name,
      url,
      active,
    }));
  }
}
