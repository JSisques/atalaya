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
import { BoardItemCommentCommand } from "./board-item-comment.command";
import type { IBoardItemCommentResult } from "./board-item-comment.result";

@CommandHandler(BoardItemCommentCommand)
export class BoardItemCommentHandler implements ICommandHandler<BoardItemCommentCommand> {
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
    body,
  }: BoardItemCommentCommand): Promise<IBoardItemCommentResult> {
    const id = itemId.value;
    const issue = await this.moves.findIssue(id);
    const doneSince = new Date(this.clock.now().getTime() - DONE_WINDOW_MS);
    if (!issue || !BoardItemViewModel.isOnBoard(issue, doneSince)) {
      throw new BoardItemNotFoundException({ id });
    }
    await this.github.comment(issue, body.value, author.value);
    return { id };
  }
}
