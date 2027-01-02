import type { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import type { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";

export interface IBoardItemMoveInput {
  author: BoardAuthorEnum;
  id: string;
  column: BoardColumnEnum;
}
