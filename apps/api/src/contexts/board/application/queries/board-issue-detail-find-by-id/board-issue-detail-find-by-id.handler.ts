import type { IClock, IQueryHandler } from "@jsisques/ddd-kit/application";
import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { QueryHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import { DONE_WINDOW_MS } from "@/contexts/board/application/constants/done-window-ms/done-window-ms.constants";
import {
  GITHUB_ISSUE_PORT_TOKEN,
  type IGithubIssuePort,
} from "@/contexts/board/application/ports/github-issue/github-issue.port";
import {
  BOARD_READ_REPOSITORY_TOKEN,
  type IBoardReadRepository,
} from "@/contexts/board/domain/repositories/board-read/board-read.repository";
import { BoardIssueDetailViewModel } from "@/contexts/board/domain/view-models/board-issue-detail/board-issue-detail.view-model";
import { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import { BoardIssueDetailFindByIdQuery } from "./board-issue-detail-find-by-id.query";

/** The detail of one issue of the board, or nothing when it is not on it. */
@QueryHandler(BoardIssueDetailFindByIdQuery)
export class BoardIssueDetailFindByIdHandler implements IQueryHandler<BoardIssueDetailFindByIdQuery> {
  constructor(
    @Inject(BOARD_READ_REPOSITORY_TOKEN)
    private readonly board: IBoardReadRepository,
    @Inject(GITHUB_ISSUE_PORT_TOKEN)
    private readonly github: IGithubIssuePort,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute({
    itemId,
  }: BoardIssueDetailFindByIdQuery): Promise<
    PaginatedResult<BoardIssueDetailViewModel>
  > {
    const id = itemId.value;
    const issue = await this.board.findIssue(id);
    const doneSince = new Date(this.clock.now().getTime() - DONE_WINDOW_MS);
    const items =
      issue && BoardItemViewModel.isOnBoard(issue, doneSince)
        ? [
            new BoardIssueDetailViewModel({
              id,
              ...(await this.github.findDetail(issue)),
            }),
          ]
        : [];
    return new PaginatedResult(items, items.length, 1, 1);
  }
}
