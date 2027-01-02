import type { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";

/** At least one of the title and the description. */
export interface IBoardItemEditInput {
  author: BoardAuthorEnum;
  id: string;
  title?: string;
  description?: string;
}
