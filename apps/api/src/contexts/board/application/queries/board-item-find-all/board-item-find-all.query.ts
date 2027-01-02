import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { Query } from "@jsisques/ddd-kit/application";
import type { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import type { IBoardItemFindAllInput } from "./board-item-find-all.input";

export class BoardItemFindAllQuery extends Query<
  PaginatedResult<BoardItemViewModel>
> {
  readonly text: string;
  readonly project: string | undefined;
  readonly notPlanned: boolean;

  constructor(input?: IBoardItemFindAllInput) {
    super();
    this.text = (input?.text ?? "").trim().toLowerCase();
    this.project = input?.project;
    this.notPlanned = input?.notPlanned ?? true;
  }
}
