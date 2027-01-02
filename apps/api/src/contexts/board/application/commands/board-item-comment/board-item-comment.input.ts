import type { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";

export interface IBoardItemCommentInput {
  author: BoardAuthorEnum;
  id: string;
  body: string;
}
