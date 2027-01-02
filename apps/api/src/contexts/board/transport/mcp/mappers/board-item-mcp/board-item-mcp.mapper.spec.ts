import { describe, expect, it } from "vitest";
import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardItemTypeEnum } from "@/contexts/board/domain/enums/board-item-type/board-item-type.enum";
import { BoardPullRequestStateEnum } from "@/contexts/board/domain/enums/board-pull-request-state/board-pull-request-state.enum";
import {
  BoardItemViewModel,
  type IBoardItemViewModelProps,
} from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import { BoardItemMcpMapper } from "./board-item-mcp.mapper";

const url = (path: string) => `https://github.example/acme/${path}`;
const shared = {
  project: "docs",
  number: 9,
  title: "Write it",
  url: url("docs/pull/9"),
  state: BoardPullRequestStateEnum.MERGED,
};
const card = (number: number, props: Partial<IBoardItemViewModelProps> = {}) =>
  // A new field of the view model has to be added here to be answered.
  Object.assign(
    new BoardItemViewModel({
      id: `id-${number}`,
      type: BoardItemTypeEnum.ISSUE,
      project: "app",
      number,
      title: `Title ${number}`,
      url: url(`app/issues/${number}`),
      column: BoardColumnEnum.BACKLOG,
      status: "Todo",
      closeReason: null,
      draft: false,
      pullRequests: [],
      ...props,
    }),
    { secret: "secret" },
  );
const lonely = (number: number, draft: boolean) =>
  card(number, {
    type: BoardItemTypeEnum.PULL_REQUEST,
    url: url(`app/pull/${number}`),
    column: BoardColumnEnum.IN_REVIEW,
    status: null,
    draft,
  });
const page = (...items: BoardItemViewModel[]) =>
  new PaginatedResult(items, items.length, 1, items.length);
const mapper = new BoardItemMcpMapper();

describe("BoardItemMcpMapper", () => {
  it("writes each field of the issues, and no pull request", () => {
    expect(
      mapper.toIssues(
        page(card(1, { pullRequests: [shared] }), lonely(2, false)),
      ),
    ).toEqual([
      {
        id: "id-1",
        project: "app",
        number: 1,
        title: "Title 1",
        url: url("app/issues/1"),
        column: "backlog",
        status: "Todo",
        closeReason: null,
        pullRequests: [{ project: "docs", number: 9, state: "merged" }],
      },
    ]);
  });

  it("writes each pull request once, with the issues that it closes", () => {
    expect(
      mapper.toPullRequests(
        page(
          lonely(3, true),
          card(1, { pullRequests: [shared] }),
          lonely(4, false),
          card(2, { pullRequests: [shared] }),
        ),
      ),
    ).toEqual([
      {
        project: "app",
        number: 3,
        title: "Title 3",
        url: url("app/pull/3"),
        state: "draft",
        issues: [],
      },
      {
        ...shared,
        issues: [
          { project: "app", number: 1 },
          { project: "app", number: 2 },
        ],
      },
      expect.objectContaining({ number: 4, state: "open", issues: [] }),
    ]);
  });

  it("counts the cards of each column, by project", () => {
    expect(
      mapper.toColumnCounts(
        page(
          card(1),
          card(2, { project: "docs", column: BoardColumnEnum.DONE }),
          card(3),
          card(4, { column: BoardColumnEnum.IN_PROGRESS }),
          lonely(5, false),
        ),
      ),
    ).toEqual([
      { project: "app", backlog: 2, "in-progress": 1, "in-review": 1, done: 0 },
      {
        project: "docs",
        backlog: 0,
        "in-progress": 0,
        "in-review": 0,
        done: 1,
      },
    ]);
  });
});
