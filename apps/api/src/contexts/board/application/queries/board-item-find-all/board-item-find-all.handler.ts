import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import type { IClock, IQueryHandler } from "@jsisques/ddd-kit/application";
import { QueryHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import { DONE_WINDOW_MS } from "@/contexts/board/application/constants/done-window-ms/done-window-ms.constants";
import { RELEASE_LABEL } from "@/contexts/board/application/constants/release-label/release-label.constants";
import {
  BOARD_READ_REPOSITORY_TOKEN,
  type IBoardReadRepository,
} from "@/contexts/board/domain/repositories/board-read/board-read.repository";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardItemTypeEnum } from "@/contexts/board/domain/enums/board-item-type/board-item-type.enum";
import { BoardPullRequestStateEnum } from "@/contexts/board/domain/enums/board-pull-request-state/board-pull-request-state.enum";
import { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import { BoardItemFindAllQuery } from "./board-item-find-all.query";

/** The cards of the board that match, in a single page, newest first. */
@QueryHandler(BoardItemFindAllQuery)
export class BoardItemFindAllHandler implements IQueryHandler<BoardItemFindAllQuery> {
  constructor(
    @Inject(BOARD_READ_REPOSITORY_TOKEN)
    private readonly board: IBoardReadRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute({
    text,
    project,
    notPlanned,
  }: BoardItemFindAllQuery): Promise<PaginatedResult<BoardItemViewModel>> {
    const issues = await this.board.findIssues(
      new Date(this.clock.now().getTime() - DONE_WINDOW_MS),
    );
    const named = new Set(issues.flatMap(({ pullRequests }) => pullRequests));
    const pullRequests = await this.board.findPullRequests([...named]);
    const byId = new Map(pullRequests.map((found) => [found.id, found]));
    const cards = [
      ...issues.map((issue) => ({
        date: issue.closedAt ?? issue.openedAt,
        item: new BoardItemViewModel({
          id: issue.id,
          type: BoardItemTypeEnum.ISSUE,
          project: BoardItemViewModel.projectOf(issue.repositoryUrl),
          number: issue.number,
          title: issue.title,
          url: issue.url,
          column: BoardItemViewModel.columnOfIssue(issue),
          status: issue.status,
          closeReason: issue.closeReason,
          draft: false,
          pullRequests: issue.pullRequests.flatMap((id) => {
            const found = byId.get(id);
            return found
              ? [
                  {
                    project: BoardItemViewModel.projectOf(found.repositoryUrl),
                    number: found.number,
                    title: found.title,
                    url: found.url,
                    state: found.state,
                  },
                ]
              : [];
          }),
        }),
      })),
      // Only an open pull request that hangs from no issue has its own card.
      ...pullRequests
        .filter(
          ({ id, state, labels }) =>
            !named.has(id) &&
            !labels.includes(RELEASE_LABEL) &&
            (state === BoardPullRequestStateEnum.OPEN ||
              state === BoardPullRequestStateEnum.DRAFT),
        )
        .map((found) => ({
          date: found.openedAt,
          item: new BoardItemViewModel({
            id: found.id,
            type: BoardItemTypeEnum.PULL_REQUEST,
            project: BoardItemViewModel.projectOf(found.repositoryUrl),
            number: found.number,
            title: found.title,
            url: found.url,
            column: BoardColumnEnum.IN_REVIEW,
            status: null,
            closeReason: null,
            draft: found.state === BoardPullRequestStateEnum.DRAFT,
            pullRequests: [],
          }),
        })),
    ];
    const items = cards
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .map(({ item }) => item)
      // The same as the filters of the web app, in its `board.screen.tsx`.
      .filter(
        (item) =>
          (notPlanned || !item.isNotPlanned) &&
          (!project || item.project === project) &&
          `${item.title} ${item.project} #${item.number}`
            .toLowerCase()
            .includes(text),
      );
    return new PaginatedResult(items, items.length, 1, items.length);
  }
}
