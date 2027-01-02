import {
  Command,
  convertFields,
  InvalidRequestException,
} from "@jsisques/ddd-kit/application";
import { EnumValueObject, StringValueObject } from "@jsisques/ddd-kit/domain";
import { ISSUE_TEXT_MAX_LENGTH } from "@/contexts/board/application/constants/issue-text-max-length/issue-text-max-length.constants";
import { ISSUE_TITLE_MAX_LENGTH } from "@/contexts/board/application/constants/issue-title-max-length/issue-title-max-length.constants";
import { NOT_BLANK_PATTERN } from "@/contexts/board/application/constants/not-blank-pattern/not-blank-pattern.constants";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import type { IBoardItemEditInput } from "./board-item-edit.input";
import type { IBoardItemEditResult } from "./board-item-edit.result";

export class BoardItemEditCommand extends Command<IBoardItemEditResult> {
  readonly author: EnumValueObject<BoardAuthorEnum>;
  readonly itemId: StringValueObject;
  readonly title?: StringValueObject;
  /** As typed: an empty one deletes the description. */
  readonly description?: StringValueObject;

  constructor(input: IBoardItemEditInput) {
    super();
    this.author = new EnumValueObject(input.author, {
      values: Object.values(BoardAuthorEnum),
    });
    if (input.title === undefined && input.description === undefined) {
      throw new InvalidRequestException([
        { detail: "Send a title or a description", pointer: "#" },
      ]);
    }
    const fields = convertFields(input, {
      id: (id) => new StringValueObject(id, { pattern: NOT_BLANK_PATTERN }),
      title: (title) =>
        title === undefined
          ? undefined
          : new StringValueObject(title.trim(), {
              maxLength: ISSUE_TITLE_MAX_LENGTH,
              pattern: NOT_BLANK_PATTERN,
            }),
      description: (description) =>
        description === undefined
          ? undefined
          : new StringValueObject(description, {
              maxLength: ISSUE_TEXT_MAX_LENGTH,
            }),
    });
    this.itemId = fields.id;
    this.title = fields.title;
    this.description = fields.description;
  }
}
