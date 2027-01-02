import type { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";

export interface IBoardItemMoveInput {
  id: string;
  column: BoardColumnEnum;
}
