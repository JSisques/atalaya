import type { IClock, ICommandHandler } from "@jsisques/ddd-kit/application";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import {
  GITHUB_ISSUE_PORT_TOKEN,
  type IGithubIssuePort,
} from "@/contexts/board/application/ports/github-issue/github-issue.port";
import {
  REPOSITORY_CATALOG_PORT_TOKEN,
  type IRepositoryCatalogPort,
} from "@/contexts/board/application/ports/repository-catalog/repository-catalog.port";
import { BoardRepositoryNotFoundException } from "@/contexts/board/domain/exceptions/board-repository-not-found/board-repository-not-found.exception";
import { GithubIssueUnconfirmedException } from "@/contexts/board/domain/exceptions/github-issue-unconfirmed/github-issue-unconfirmed.exception";
import {
  BOARD_ISSUE_WRITE_REPOSITORY_TOKEN,
  type IBoardIssueWriteRepository,
} from "@/contexts/board/domain/repositories/board-issue-write/board-issue-write.repository";
import { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import { BoardItemCreateCommand } from "./board-item-create.command";
import type { IBoardItemCreateResult } from "./board-item-create.result";

@CommandHandler(BoardItemCreateCommand)
export class BoardItemCreateHandler implements ICommandHandler<BoardItemCreateCommand> {
  constructor(
    @Inject(REPOSITORY_CATALOG_PORT_TOKEN)
    private readonly repositories: IRepositoryCatalogPort,
    @Inject(GITHUB_ISSUE_PORT_TOKEN)
    private readonly github: IGithubIssuePort,
    @Inject(BOARD_ISSUE_WRITE_REPOSITORY_TOKEN)
    private readonly issues: IBoardIssueWriteRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute({
    author,
    repositoryId,
    repositoryName,
    type,
    title,
    description,
  }: BoardItemCreateCommand): Promise<IBoardItemCreateResult> {
    const all = await this.repositories.findAll();
    const repository = repositoryName
      ? repositoryName.findIn(all)
      : all.find(({ id, active }) => active && id === repositoryId?.value);
    if (!repository) {
      throw new BoardRepositoryNotFoundException({
        repository: repositoryId?.value ?? "",
      });
    }
    const created = await this.github.create(
      repository.url,
      {
        type: type.value,
        title: title.value,
        description: description.value,
      },
      author.value,
    );
    // The id that the worker will give to it.
    const id = `${repository.id}/issue/${created.number}`;
    try {
      await this.issues.saveCreation({
        ...created,
        issueId: id,
        repositoryId: repository.id,
        createdAt: this.clock.now(),
      });
    } catch (error) {
      // Only its name: the message of the database quotes the title.
      throw new GithubIssueUnconfirmedException({
        cause: new Error(
          `The created issue was not stored: ${(error as Error).name}`,
        ),
      });
    }
    return {
      id,
      project: BoardItemViewModel.projectOf(created.url),
      number: created.number,
    };
  }
}
