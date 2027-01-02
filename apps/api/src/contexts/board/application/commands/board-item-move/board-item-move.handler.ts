import type { IClock, ICommandHandler } from "@jsisques/ddd-kit/application";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import { DONE_WINDOW_MS } from "@/contexts/board/application/constants/done-window-ms/done-window-ms.constants";
import {
  GITHUB_ISSUE_PORT_TOKEN,
  type IGithubIssuePort,
} from "@/contexts/board/application/ports/github-issue/github-issue.port";
import { BoardItemNotFoundException } from "@/contexts/board/domain/exceptions/board-item-not-found/board-item-not-found.exception";
import {
  BOARD_MOVE_WRITE_REPOSITORY_TOKEN,
  type IBoardMoveWriteRepository,
} from "@/contexts/board/domain/repositories/board-move-write/board-move-write.repository";
import { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import { BoardItemMoveCommand } from "./board-item-move.command";
import type { IBoardItemMoveResult } from "./board-item-move.result";

@CommandHandler(BoardItemMoveCommand)
export class BoardItemMoveHandler implements ICommandHandler<BoardItemMoveCommand> {
  constructor(
    @Inject(GITHUB_ISSUE_PORT_TOKEN)
    private readonly github: IGithubIssuePort,
    @Inject(BOARD_MOVE_WRITE_REPOSITORY_TOKEN)
    private readonly moves: IBoardMoveWriteRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute({
    author,
    itemId,
    column,
  }: BoardItemMoveCommand): Promise<IBoardItemMoveResult> {
    const id = itemId.value;
    const now = this.clock.now();
    const issue = await this.moves.findIssue(id);
    // Only what is on the board can be moved, and of it only the issues.
    const doneSince = new Date(now.getTime() - DONE_WINDOW_MS);
    if (!issue || !BoardItemViewModel.isOnBoard(issue, doneSince)) {
      throw new BoardItemNotFoundException({ id });
    }
    // Else a card with another status of the column, such as Todo, would change.
    if (BoardItemViewModel.columnOfIssue(issue) !== column.value) {
      const status = await this.github.move(issue, column.value, author.value);
      await this.moves.save({
        ...status,
        issueId: id,
        movedAt: now,
        fromStatusId: issue.workerStatusId,
        fromClosedAt: issue.workerClosedAt,
      });
    }
    return { id };
  }
}
