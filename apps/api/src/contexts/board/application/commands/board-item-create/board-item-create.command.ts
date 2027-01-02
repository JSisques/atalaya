import { Command, convertFields } from "@jsisques/ddd-kit/application";
import { EnumValueObject, StringValueObject } from "@jsisques/ddd-kit/domain";
import { ISSUE_TEXT_MAX_LENGTH } from "@/contexts/board/application/constants/issue-text-max-length/issue-text-max-length.constants";
import { ISSUE_TITLE_MAX_LENGTH } from "@/contexts/board/application/constants/issue-title-max-length/issue-title-max-length.constants";
import { NOT_BLANK_PATTERN } from "@/contexts/board/application/constants/not-blank-pattern/not-blank-pattern.constants";
import { BoardIssueTypeEnum } from "@/contexts/board/domain/enums/board-issue-type/board-issue-type.enum";
import type { IBoardItemCreateInput } from "./board-item-create.input";
import type { IBoardItemCreateResult } from "./board-item-create.result";

export class BoardItemCreateCommand extends Command<IBoardItemCreateResult> {
  readonly repositoryId: StringValueObject;
  readonly type: EnumValueObject<BoardIssueTypeEnum>;
  readonly title: StringValueObject;
  /** As typed. */
  readonly description: StringValueObject;

  constructor(input: IBoardItemCreateInput) {
    super();
    const fields = convertFields(input, {
      repositoryId: (repositoryId) =>
        new StringValueObject(repositoryId, { pattern: NOT_BLANK_PATTERN }),
      type: (type) =>
        new EnumValueObject(type, {
          values: Object.values(BoardIssueTypeEnum),
        }),
      title: (title) =>
        new StringValueObject(title.trim(), {
          maxLength: ISSUE_TITLE_MAX_LENGTH,
          pattern: NOT_BLANK_PATTERN,
        }),
      description: (description) =>
        new StringValueObject(description, {
          maxLength: ISSUE_TEXT_MAX_LENGTH,
        }),
    });
    this.repositoryId = fields.repositoryId;
    this.type = fields.type;
    this.title = fields.title;
    this.description = fields.description;
  }
}
