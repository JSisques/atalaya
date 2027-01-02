import { describe, expect, it, vi } from "vitest";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardItemNotFoundException } from "@/contexts/board/domain/exceptions/board-item-not-found/board-item-not-found.exception";
import { GithubMoveRejectedException } from "@/contexts/board/domain/exceptions/github-move-rejected/github-move-rejected.exception";
import type { IBoardIssue } from "@/contexts/board/domain/interfaces/board-issue/board-issue.interface";
import { BoardItemMoveCommand } from "./board-item-move.command";
import { BoardItemMoveHandler } from "./board-item-move.handler";

const now = new Date("2026-03-20T12:00:00.000Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);

const issue = (props: Partial<IBoardIssue> = {}): IBoardIssue => ({
  id: "https://github.example/issues/1",
  number: 1,
  title: "sample",
  url: "https://github.example/acme/sample-app/issues/1",
  repositoryUrl: "https://github.example/acme/sample-app/issues/1",
  openedAt: daysAgo(30),
  closedAt: null,
  closeReason: null,
  statusColumn: BoardColumnEnum.BACKLOG,
  status: "Todo",
  pullRequests: [],
  workerStatusId: "3",
  workerClosedAt: null,
  workerTitle: "sample",
  ...props,
});
const moved = {
  statusId: "4",
  statusName: "In progress",
  closedAt: null,
  closeReason: null,
};

function setUp(found: IBoardIssue = issue()) {
  const github = { move: vi.fn().mockResolvedValue(moved) };
  const moves = {
    findIssue: vi.fn(async (id: string) => (id === found.id ? found : null)),
    save: vi.fn(),
  };
  const handler = new BoardItemMoveHandler(github as never, moves, {
    now: () => now,
  });
  return { handler, github, moves };
}
const move = (column: BoardColumnEnum, id = issue().id) =>
  new BoardItemMoveCommand({ author: BoardAuthorEnum.APP, id, column });

describe("BoardItemMoveHandler", () => {
  it("writes to GitHub, and keeps the move with what the worker said", async () => {
    const { handler, github, moves } = setUp(
      // A move that the worker has not read yet.
      issue({ statusColumn: BoardColumnEnum.IN_REVIEW }),
    );

    await expect(
      handler.execute(move(BoardColumnEnum.IN_PROGRESS)),
    ).resolves.toEqual({ id: issue().id });

    expect(github.move).toHaveBeenCalledWith(
      expect.objectContaining({ number: 1 }),
      BoardColumnEnum.IN_PROGRESS,
      BoardAuthorEnum.APP,
    );
    expect(moves.save).toHaveBeenCalledWith({
      ...moved,
      issueId: issue().id,
      movedAt: now,
      fromStatusId: "3",
      fromClosedAt: null,
    });
  });

  it.each([
    ["an open issue", issue(), BoardColumnEnum.BACKLOG],
    ["a closed issue", issue({ closedAt: daysAgo(1) }), BoardColumnEnum.DONE],
  ])(
    "does nothing when %s is already in the column",
    async (_, found, column) => {
      const { handler, github, moves } = setUp(found);

      await handler.execute(move(column));

      expect(github.move).not.toHaveBeenCalled();
      expect(moves.save).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["is not a stored issue", issue(), "a pull request"],
    ["closed over 14 days ago", issue({ closedAt: daysAgo(15) }), issue().id],
  ])("fails with no call for what %s", async (_, found, id) => {
    const { handler, github, moves } = setUp(found);

    await expect(
      handler.execute(move(BoardColumnEnum.BACKLOG, id)),
    ).rejects.toThrow(BoardItemNotFoundException);
    expect(github.move).not.toHaveBeenCalled();
    expect(moves.save).not.toHaveBeenCalled();
  });

  it("keeps nothing when GitHub rejects the move", async () => {
    const { handler, github, moves } = setUp();
    github.move.mockRejectedValue(
      new GithubMoveRejectedException({ reason: "422" }),
    );

    await expect(handler.execute(move(BoardColumnEnum.DONE))).rejects.toThrow(
      GithubMoveRejectedException,
    );
    expect(moves.save).not.toHaveBeenCalled();
  });

  it.each([
    ["", BoardColumnEnum.DONE],
    [" ", BoardColumnEnum.DONE],
    ["1", "todo" as BoardColumnEnum],
  ])("rejects the id %j and the column %j", (id, column) => {
    expect(() => move(column, id)).toThrow(
      expect.objectContaining({ code: "INVALID_REQUEST" }),
    );
  });
});
