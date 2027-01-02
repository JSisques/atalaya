import type { BoardCloseReasonEnum } from "@/contexts/board/domain/enums/board-close-reason/board-close-reason.enum";

/** A move that the worker may not have read yet. */
export interface IBoardMove {
  issueId: string;
  statusId: string;
  statusName: string;
  closedAt: Date | null;
  closeReason: BoardCloseReasonEnum | null;
  movedAt: Date;
  /** What the worker said at the move: while it says so, the move wins. */
  fromStatusId: string | null;
  fromClosedAt: Date | null;
}
