import {
  Command,
  convertFields,
  InvalidRequestException,
} from "@jsisques/ddd-kit/application";
import { EnumValueObject, StringValueObject } from "@jsisques/ddd-kit/domain";
import { ISSUE_TEXT_MAX_LENGTH } from "@/contexts/board/application/constants/issue-text-max-length/issue-text-max-length.constants";
import { ISSUE_TITLE_MAX_LENGTH } from "@/contexts/board/application/constants/issue-title-max-length/issue-title-max-length.constants";
import { NOT_BLANK_PATTERN } from "@/contexts/board/application/constants/not-blank-pattern/not-blank-pattern.constants";
import { BoardIssueTypeEnum } from "@/contexts/board/domain/enums/board-issue-type/board-issue-type.enum";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardRepositoryNameValueObject } from "@/contexts/board/domain/value-objects/board-repository-name/board-repository-name.vo";
import type { IBoardItemCreateInput } from "./board-item-create.input";
import type { IBoardItemCreateResult } from "./board-item-create.result";

export class BoardItemCreateCommand extends Command<IBoardItemCreateResult> {
  readonly author: EnumValueObject<BoardAuthorEnum>;
  /** Exactly one of this and the name. */
  readonly repositoryId?: StringValueObject;
  readonly repositoryName?: BoardRepositoryNameValueObject;
  readonly type: EnumValueObject<BoardIssueTypeEnum>;
  readonly title: StringValueObject;
  /** As typed. */
  readonly description: StringValueObject;

  constructor(input: IBoardItemCreateInput) {
    super();
    this.author = new EnumValueObject(input.author, {
      values: Object.values(BoardAuthorEnum),
    });
    if (
      (input.repositoryId === undefined) ===
      (input.repositoryName === undefined)
    ) {
      throw new InvalidRequestException([
        { detail: "Send the id or the name of a repository", pointer: "#" },
      ]);
    }
    const fields = convertFields(input, {
      repositoryId: (repositoryId) =>
        repositoryId === undefined
          ? undefined
          : new StringValueObject(repositoryId, { pattern: NOT_BLANK_PATTERN }),
      repositoryName: (repositoryName) =>
        repositoryName === undefined
          ? undefined
          : new BoardRepositoryNameValueObject(repositoryName),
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
    this.repositoryName = fields.repositoryName;
    this.type = fields.type;
    this.title = fields.title;
    this.description = fields.description;
  }
}
