import { describe, expect, it, vi } from "vitest";
import { BoardCloseReasonEnum } from "@/contexts/board/domain/enums/board-close-reason/board-close-reason.enum";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardPullRequestStateEnum } from "@/contexts/board/domain/enums/board-pull-request-state/board-pull-request-state.enum";
import type { IBoardIssue } from "@/contexts/board/domain/interfaces/board-issue/board-issue.interface";
import type { IBoardPullRequest } from "@/contexts/board/domain/interfaces/board-pull-request/board-pull-request.interface";
import { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import { BoardItemFindAllHandler } from "./board-item-find-all.handler";
import type { IBoardItemFindAllInput } from "./board-item-find-all.input";
import { BoardItemFindAllQuery } from "./board-item-find-all.query";

const url = (name: string, path: string) =>
  `https://github.example/acme/${name}/${path}`;

const issue = (
  id: string,
  openedDay: number,
  props: Partial<IBoardIssue> = {},
): IBoardIssue => ({
  id,
  number: openedDay,
  title: id,
  url: url("sample-app", `issues/${openedDay}`),
  repositoryUrl: url("sample-app", "issues/1"),
  openedAt: new Date(Date.UTC(2026, 0, openedDay)),
  closedAt: null,
  closeReason: null,
  statusColumn: BoardColumnEnum.BACKLOG,
  status: null,
  pullRequests: [],
  workerStatusId: null,
  workerClosedAt: null,
  workerTitle: "sample",
  ...props,
});

const pullRequest = (
  id: string,
  openedDay: number,
  props: Partial<IBoardPullRequest> = {},
): IBoardPullRequest => ({
  id,
  number: openedDay,
  title: id,
  url: url("sample-app", `pull/${openedDay}`),
  repositoryUrl: url("sample-app", "issues/1"),
  openedAt: new Date(Date.UTC(2026, 0, openedDay)),
  state: BoardPullRequestStateEnum.OPEN,
  labels: [],
  ...props,
});

async function run(
  issues: IBoardIssue[],
  pullRequests: IBoardPullRequest[] = [],
  filters: IBoardItemFindAllInput = {},
) {
  const board = {
    findIssue: vi.fn(),
    findIssues: vi.fn().mockResolvedValue(issues),
    findPullRequests: vi.fn().mockResolvedValue(pullRequests),
  };
  const clock = { now: () => new Date("2026-03-20T12:00:00.000Z") };
  const result = await new BoardItemFindAllHandler(board, clock).execute(
    new BoardItemFindAllQuery(filters),
  );
  return { board, result };
}

describe("BoardItemFindAllHandler", () => {
  it("asks for the issues closed in the last 14 days, and for the pull requests that they name", async () => {
    const { board } = await run([
      issue("a", 1, { pullRequests: ["x", "y"] }),
      issue("b", 2, { pullRequests: ["y"] }),
    ]);

    expect(board.findIssues).toHaveBeenCalledWith(
      new Date("2026-03-06T12:00:00.000Z"),
    );
    expect(board.findPullRequests).toHaveBeenCalledWith(["x", "y"]);
  });

  it("puts an open issue in the column of its status, and a closed one in done", async () => {
    const { result } = await run([
      issue("backlog", 1),
      issue("doing", 2, { statusColumn: BoardColumnEnum.IN_PROGRESS }),
      issue("reviewing", 3, { statusColumn: BoardColumnEnum.IN_REVIEW }),
      issue("closed", 4, {
        statusColumn: BoardColumnEnum.IN_PROGRESS,
        closedAt: new Date("2026-03-10T00:00:00Z"),
        closeReason: BoardCloseReasonEnum.DUPLICATE,
        status: "In progress",
      }),
    ]);

    expect(result.items.map(({ id, column }) => [id, column])).toEqual([
      ["closed", "done"],
      ["reviewing", "in-review"],
      ["doing", "in-progress"],
      ["backlog", "backlog"],
    ]);
    expect(result).toMatchObject({ total: 4, page: 1, pageSize: 4 });
    expect(result.items[0]).toBeInstanceOf(BoardItemViewModel);
    expect({ ...result.items[0] }).toEqual({
      id: "closed",
      type: "issue",
      project: "sample-app",
      number: 4,
      title: "closed",
      url: url("sample-app", "issues/4"),
      column: "done",
      status: "In progress",
      closeReason: "duplicate",
      draft: false,
      pullRequests: [],
    });
  });

  it("orders by when they were closed, or opened if they are open", async () => {
    const { result } = await run(
      [
        issue("closed last", 1, { closedAt: new Date("2026-03-19T00:00:00Z") }),
        issue("opened", 9),
      ],
      [pullRequest("opened later", 10)],
    );

    expect(result.items.map(({ id }) => id)).toEqual([
      "closed last",
      "opened later",
      "opened",
    ]);
  });

  it("hangs every pull request from each issue that it closes", async () => {
    const other = pullRequest("merged", 5, {
      url: url("sample-docs", "pull/5"),
      repositoryUrl: url("sample-docs", "pull/5"),
      state: BoardPullRequestStateEnum.MERGED,
    });
    const { result } = await run(
      [
        issue("b", 2, { pullRequests: ["merged"] }),
        issue("a", 1, { pullRequests: ["merged", "closed", "no row"] }),
      ],
      [
        other,
        pullRequest("closed", 6, { state: BoardPullRequestStateEnum.CLOSED }),
      ],
    );

    const hanging = {
      project: "sample-docs",
      number: 5,
      title: "merged",
      url: url("sample-docs", "pull/5"),
      state: "merged",
    };
    expect(result.items.map(({ id }) => id)).toEqual(["b", "a"]);
    expect(result.items[0]!.pullRequests).toEqual([hanging]);
    expect(result.items[1]!.pullRequests).toEqual([
      hanging,
      expect.objectContaining({ title: "closed", state: "closed" }),
    ]);
  });

  it("gives its own card to each open pull request with no issue, but the release one", async () => {
    const { result } = await run(
      [issue("a", 1, { pullRequests: ["hanging"] })],
      [
        pullRequest("hanging", 2),
        pullRequest("open", 3),
        pullRequest("draft", 4, { state: BoardPullRequestStateEnum.DRAFT }),
        pullRequest("release", 5, { labels: ["autorelease: pending"] }),
        pullRequest("merged", 6, { state: BoardPullRequestStateEnum.MERGED }),
        pullRequest("closed", 7, { state: BoardPullRequestStateEnum.CLOSED }),
      ],
    );

    expect(result.items.map(({ id }) => id)).toEqual(["draft", "open", "a"]);
    expect({ ...result.items[0] }).toEqual({
      id: "draft",
      type: "pull-request",
      project: "sample-app",
      number: 4,
      title: "draft",
      url: url("sample-app", "pull/4"),
      column: "in-review",
      status: null,
      closeReason: null,
      draft: true,
      pullRequests: [],
    });
    expect(result.items[1]!.draft).toBe(false);
  });

  it("names the project as the newest row of its repository", async () => {
    const { result } = await run([
      issue("a", 1, {
        url: url("old-name", "issues/1"),
        repositoryUrl: url("new-name", "issues/9"),
      }),
    ]);

    expect(result.items[0]).toMatchObject({
      project: "new-name",
      url: url("old-name", "issues/1"),
    });
  });

  it.each<[IBoardItemFindAllInput, string[]]>([
    [{}, ["Pull", "Dropped", "Repeated", "Finished", "Other", "Sign in"]],
    [{ text: "  SIGN " }, ["Sign in"]],
    [{ text: "#2" }, ["Other"]],
    [{ text: "sample-docs" }, ["Other"]],
    [{ text: "nothing" }, []],
    [{ project: "sample-docs" }, ["Other"]],
    [{ project: "sample" }, []],
    [{ notPlanned: false }, ["Pull", "Finished", "Other", "Sign in"]],
    [{ text: "#5", notPlanned: false }, []],
    [
      { text: "i", project: "sample-app", notPlanned: false },
      ["Finished", "Sign in"],
    ],
  ])("filters by %j, as the web app does", async (filters, titles) => {
    const closed = (day: number, closeReason: BoardCloseReasonEnum) => ({
      closedAt: new Date(Date.UTC(2026, 2, day)),
      closeReason,
    });
    const { result } = await run(
      [
        issue("Sign in", 1),
        issue("Other", 2, {
          repositoryUrl: url("sample-docs", "issues/2"),
        }),
        issue("Finished", 3, closed(10, BoardCloseReasonEnum.COMPLETED)),
        issue("Repeated", 4, closed(11, BoardCloseReasonEnum.DUPLICATE)),
        issue("Dropped", 5, closed(12, BoardCloseReasonEnum.NOT_PLANNED)),
      ],
      [pullRequest("Pull", 6, { openedAt: new Date("2026-03-19T00:00:00Z") })],
      filters,
    );

    expect(result.items.map(({ title }) => title)).toEqual(titles);
    expect(result.total).toBe(titles.length);
  });
});
