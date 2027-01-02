import type { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import type { IBoardIssue } from "@/contexts/board/domain/interfaces/board-issue/board-issue.interface";
import type { IBoardMove } from "@/contexts/board/domain/interfaces/board-move/board-move.interface";

export const GITHUB_ISSUE_PORT_TOKEN = Symbol("GITHUB_ISSUE_PORT_TOKEN");

/** The issue as the provider has it after a move. */
export type IGithubIssuePortResult = Pick<
  IBoardMove,
  "statusId" | "statusName" | "closedAt" | "closeReason"
>;

/** Writes to issues as the owner. */
export interface IGithubIssuePort {
  move(
    issue: Pick<IBoardIssue, "repositoryUrl" | "number">,
    column: BoardColumnEnum,
  ): Promise<IGithubIssuePortResult>;
}
