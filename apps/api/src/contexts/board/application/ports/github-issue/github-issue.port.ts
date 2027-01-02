import type { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import type { BoardIssueTypeEnum } from "@/contexts/board/domain/enums/board-issue-type/board-issue-type.enum";
import type { IBoardIssueCreation } from "@/contexts/board/domain/interfaces/board-issue-creation/board-issue-creation.interface";
import type { IBoardIssue } from "@/contexts/board/domain/interfaces/board-issue/board-issue.interface";
import type { IBoardMove } from "@/contexts/board/domain/interfaces/board-move/board-move.interface";
import type { IBoardIssueDetailViewModelProps } from "@/contexts/board/domain/view-models/board-issue-detail/board-issue-detail.view-model";

export const GITHUB_ISSUE_PORT_TOKEN = Symbol("GITHUB_ISSUE_PORT_TOKEN");

/** The issue as the provider has it after a move. */
export type IGithubIssuePortResult = Pick<
  IBoardMove,
  "statusId" | "statusName" | "closedAt" | "closeReason"
>;

/** Where an issue is in the provider. */
export type IGithubIssuePortTarget = Pick<
  IBoardIssue,
  "repositoryUrl" | "number"
>;

/** The issue as the provider made it. */
export type IGithubIssuePortCreated = Pick<
  IBoardIssueCreation,
  "number" | "title" | "url" | "openedAt" | "statusId" | "statusName"
>;

/** Reads and writes issues as the owner. */
export interface IGithubIssuePort {
  move(
    issue: IGithubIssuePortTarget,
    column: BoardColumnEnum,
  ): Promise<IGithubIssuePortResult>;

  create(
    repositoryUrl: string,
    issue: { type: BoardIssueTypeEnum; title: string; description: string },
  ): Promise<IGithubIssuePortCreated>;

  /** Changes only what is given, and gives the title that it has after. */
  edit(
    issue: IGithubIssuePortTarget,
    changes: { title?: string; description?: string },
  ): Promise<{ title: string }>;

  comment(issue: IGithubIssuePortTarget, body: string): Promise<void>;

  findDetail(
    issue: IGithubIssuePortTarget,
  ): Promise<Omit<IBoardIssueDetailViewModelProps, "id">>;
}
