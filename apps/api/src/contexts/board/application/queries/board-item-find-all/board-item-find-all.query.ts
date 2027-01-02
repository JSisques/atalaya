import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Query } from "@jsisques/ddd-kit/application";
import type { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";

export class BoardItemFindAllQuery extends Query<
  PaginatedResult<BoardItemViewModel>
> {}
