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
import { GithubIssueFailedException } from "@/contexts/board/domain/exceptions/github-issue-failed/github-issue-failed.exception";
import {
  BOARD_ISSUE_WRITE_REPOSITORY_TOKEN,
  type IBoardIssueWriteRepository,
} from "@/contexts/board/domain/repositories/board-issue-write/board-issue-write.repository";
import {
  BOARD_MOVE_WRITE_REPOSITORY_TOKEN,
  type IBoardMoveWriteRepository,
} from "@/contexts/board/domain/repositories/board-move-write/board-move-write.repository";
import { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import { BoardItemEditCommand } from "./board-item-edit.command";
import type { IBoardItemEditResult } from "./board-item-edit.result";

@CommandHandler(BoardItemEditCommand)
export class BoardItemEditHandler implements ICommandHandler<BoardItemEditCommand> {
  constructor(
    @Inject(GITHUB_ISSUE_PORT_TOKEN)
    private readonly github: IGithubIssuePort,
    @Inject(BOARD_MOVE_WRITE_REPOSITORY_TOKEN)
    private readonly moves: IBoardMoveWriteRepository,
    @Inject(BOARD_ISSUE_WRITE_REPOSITORY_TOKEN)
    private readonly issues: IBoardIssueWriteRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute({
    author,
    itemId,
    title,
    description,
  }: BoardItemEditCommand): Promise<IBoardItemEditResult> {
    const id = itemId.value;
    const now = this.clock.now();
    const issue = await this.moves.findIssue(id);
    const doneSince = new Date(now.getTime() - DONE_WINDOW_MS);
    if (!issue || !BoardItemViewModel.isOnBoard(issue, doneSince)) {
      throw new BoardItemNotFoundException({ id });
    }
    const edited = await this.github.edit(
      issue,
      {
        ...(title && { title: title.value }),
        ...(description && { description: description.value }),
      },
      author.value,
    );
    // The description is read from GitHub, so only a title is kept.
    if (title) {
      try {
        await this.issues.saveRename({
          issueId: id,
          title: edited.title,
          fromTitle: issue.workerTitle,
          renamedAt: now,
        });
      } catch (error) {
        // Only its name: the message of the database quotes the title.
        throw new GithubIssueFailedException({
          cause: new Error(
            `The new title was not stored: ${(error as Error).name}`,
          ),
        });
      }
    }
    return { id };
  }
}
