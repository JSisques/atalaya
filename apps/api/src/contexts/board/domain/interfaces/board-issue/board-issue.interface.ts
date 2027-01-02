import type { BoardCloseReasonEnum } from "@/contexts/board/domain/enums/board-close-reason/board-close-reason.enum";
import type { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";

/** A stored issue of an active repository. */
export interface IBoardIssue {
  id: string;
  number: number;
  title: string;
  url: string;
  /** The url of the newest row of its repository, which has its current name. */
  repositoryUrl: string;
  openedAt: Date;
  closedAt: Date | null;
  closeReason: BoardCloseReasonEnum | null;
  /** The column that its status gives while it is open. */
  statusColumn: BoardColumnEnum;
  status: string | null;
  /** Ids of pull requests, which may not have a row. */
  pullRequests: string[];
}
