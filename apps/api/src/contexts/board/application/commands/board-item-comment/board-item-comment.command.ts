import { Command, convertFields } from "@jsisques/ddd-kit/application";
import { EnumValueObject, StringValueObject } from "@jsisques/ddd-kit/domain";
import { ISSUE_TEXT_MAX_LENGTH } from "@/contexts/board/application/constants/issue-text-max-length/issue-text-max-length.constants";
import { NOT_BLANK_PATTERN } from "@/contexts/board/application/constants/not-blank-pattern/not-blank-pattern.constants";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import type { IBoardItemCommentInput } from "./board-item-comment.input";
import type { IBoardItemCommentResult } from "./board-item-comment.result";

export class BoardItemCommentCommand extends Command<IBoardItemCommentResult> {
  readonly author: EnumValueObject<BoardAuthorEnum>;
  readonly itemId: StringValueObject;
  /** As typed. */
  readonly body: StringValueObject;

  constructor(input: IBoardItemCommentInput) {
    super();
    this.author = new EnumValueObject(input.author, {
      values: Object.values(BoardAuthorEnum),
    });
    const fields = convertFields(input, {
      id: (id) => new StringValueObject(id, { pattern: NOT_BLANK_PATTERN }),
      body: (body) =>
        new StringValueObject(body, {
          maxLength: ISSUE_TEXT_MAX_LENGTH,
          // Some text that is not a space.
          pattern: /\S/,
        }),
    });
    this.itemId = fields.id;
    this.body = fields.body;
  }
}
