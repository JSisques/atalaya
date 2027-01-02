import type { IBoardIssue } from "@/contexts/board/domain/interfaces/board-issue/board-issue.interface";
import type { IBoardMove } from "@/contexts/board/domain/interfaces/board-move/board-move.interface";

export const BOARD_MOVE_WRITE_REPOSITORY_TOKEN = Symbol(
  "BOARD_MOVE_WRITE_REPOSITORY_TOKEN",
);

export interface IBoardMoveWriteRepository {
  /** The stored issue of an active repository, as the board shows it. */
  findIssue(id: string): Promise<IBoardIssue | null>;
  /** Replaces the move that the issue had. */
  save(move: IBoardMove): Promise<void>;
}
