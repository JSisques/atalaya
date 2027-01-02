import { Command, convertFields } from "@jsisques/ddd-kit/application";
import { EnumValueObject, StringValueObject } from "@jsisques/ddd-kit/domain";
import { NOT_BLANK_PATTERN } from "@/contexts/board/application/constants/not-blank-pattern/not-blank-pattern.constants";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import type { IBoardItemMoveInput } from "./board-item-move.input";
import type { IBoardItemMoveResult } from "./board-item-move.result";

export class BoardItemMoveCommand extends Command<IBoardItemMoveResult> {
  readonly author: EnumValueObject<BoardAuthorEnum>;
  readonly itemId: StringValueObject;
  readonly column: EnumValueObject<BoardColumnEnum>;

  constructor(input: IBoardItemMoveInput) {
    super();
    this.author = new EnumValueObject(input.author, {
      values: Object.values(BoardAuthorEnum),
    });
    const fields = convertFields(input, {
      id: (id) => new StringValueObject(id, { pattern: NOT_BLANK_PATTERN }),
      column: (column) =>
        new EnumValueObject(column, {
          values: Object.values(BoardColumnEnum),
        }),
    });
    this.itemId = fields.id;
    this.column = fields.column;
  }
}
