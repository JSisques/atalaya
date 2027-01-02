import type { IQueryBus } from "@jsisques/ddd-kit/application";
import { QUERY_BUS } from "@jsisques/nestjs-kit/cqrs";
import { Inject, Injectable } from "@nestjs/common";
import type { IRepositoryCatalogPort } from "@/contexts/board/application/ports/repository-catalog/repository-catalog.port";
import { GithubIssueFailedException } from "@/contexts/board/domain/exceptions/github-issue-failed/github-issue-failed.exception";
import type { IBoardRepository } from "@/contexts/board/domain/interfaces/board-repository/board-repository.interface";
import { RepositoryFindAllQuery } from "@/contexts/repositories/application/queries/repository-find-all/repository-find-all.query";

/** Asks the `repositories` context, which reads them from GitHub. */
@Injectable()
export class RepositoryCatalogAdapter implements IRepositoryCatalogPort {
  constructor(@Inject(QUERY_BUS) private readonly queryBus: IQueryBus) {}

  async findAll(): Promise<IBoardRepository[]> {
    let items;
    try {
      ({ items } = await this.queryBus.ask(new RepositoryFindAllQuery()));
    } catch (cause) {
      throw new GithubIssueFailedException({ cause });
    }
    return items.map(({ id, name, url, active }) => ({
      id,
      name,
      url,
      active,
    }));
  }
}
