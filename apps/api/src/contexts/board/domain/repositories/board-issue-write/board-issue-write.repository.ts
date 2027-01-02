import type { IBoardIssueCreation } from "@/contexts/board/domain/interfaces/board-issue-creation/board-issue-creation.interface";
import type { IBoardIssueRename } from "@/contexts/board/domain/interfaces/board-issue-rename/board-issue-rename.interface";

export const BOARD_ISSUE_WRITE_REPOSITORY_TOKEN = Symbol(
  "BOARD_ISSUE_WRITE_REPOSITORY_TOKEN",
);

/**
 * What the api changed in GitHub and the board shows before the worker reads it.
 * Each save is committed when it ends, so that its failure reaches the caller.
 */
export interface IBoardIssueWriteRepository {
  saveCreation(creation: IBoardIssueCreation): Promise<void>;
  /** Replaces the rename that the issue had. */
  saveRename(rename: IBoardIssueRename): Promise<void>;
}
