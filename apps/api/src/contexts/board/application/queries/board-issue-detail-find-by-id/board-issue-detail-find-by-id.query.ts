import { convertFields, Query } from "@jsisques/ddd-kit/application";
import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { StringValueObject } from "@jsisques/ddd-kit/domain";
import { NOT_BLANK_PATTERN } from "@/contexts/board/application/constants/not-blank-pattern/not-blank-pattern.constants";
import type { BoardIssueDetailViewModel } from "@/contexts/board/domain/view-models/board-issue-detail/board-issue-detail.view-model";
import type { IBoardIssueDetailFindByIdInput } from "./board-issue-detail-find-by-id.input";

export class BoardIssueDetailFindByIdQuery extends Query<
  PaginatedResult<BoardIssueDetailViewModel>
> {
  readonly itemId: StringValueObject;

  constructor(input: IBoardIssueDetailFindByIdInput) {
    super();
    this.itemId = convertFields(input, {
      id: (id) => new StringValueObject(id, { pattern: NOT_BLANK_PATTERN }),
    }).id;
  }
}
