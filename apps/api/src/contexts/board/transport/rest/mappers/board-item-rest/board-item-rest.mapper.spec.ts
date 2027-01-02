import { describe, expect, it } from "vitest";
import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardItemTypeEnum } from "@/contexts/board/domain/enums/board-item-type/board-item-type.enum";
import { BoardPullRequestStateEnum } from "@/contexts/board/domain/enums/board-pull-request-state/board-pull-request-state.enum";
import { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import { BoardItemRestMapper } from "./board-item-rest.mapper";

const pullRequest = {
  project: "sample-docs",
  number: 2,
  title: "Docs",
  url: "https://github.example/acme/sample-docs/pull/2",
  state: BoardPullRequestStateEnum.OPEN,
};
const fields = {
  id: "1",
  type: BoardItemTypeEnum.ISSUE,
  project: "sample-app",
  number: 1,
  title: "Sample",
  url: "https://github.example/acme/sample-app/issues/1",
  column: BoardColumnEnum.BACKLOG,
  status: "Todo",
  closeReason: null,
  draft: false,
};

describe("BoardItemRestMapper", () => {
  it("writes each field of the list", () => {
    const found = Object.assign(
      new BoardItemViewModel({
        ...fields,
        pullRequests: [{ ...pullRequest, ...{ secret: "secret" } }],
      }),
      { secret: "secret" },
    );

    expect(
      new BoardItemRestMapper().toListResponse(
        new PaginatedResult([found], 1, 1, 1),
      ),
    ).toEqual({ items: [{ ...fields, pullRequests: [pullRequest] }] });
  });
});
