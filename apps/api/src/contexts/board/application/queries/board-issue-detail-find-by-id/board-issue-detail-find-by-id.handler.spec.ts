import { describe, expect, it, vi } from "vitest";
import { BoardIssueDetailFindByIdHandler } from "./board-issue-detail-find-by-id.handler";
import { BoardIssueDetailFindByIdQuery } from "./board-issue-detail-find-by-id.query";

const now = new Date("2026-03-20T12:00:00.000Z");
const detail = {
  title: "the title",
  description: "",
  author: null,
  comments: [],
  commentCount: 0,
};

function setUp(closedAt: Date | null = null) {
  const board = {
    findIssue: vi.fn(async (id: string) => (id === "1" ? { closedAt } : null)),
  };
  const github = { findDetail: vi.fn().mockResolvedValue(detail) };
  const handler = new BoardIssueDetailFindByIdHandler(
    board as never,
    github as never,
    { now: () => now },
  );
  const ask = (id: string) =>
    handler.execute(new BoardIssueDetailFindByIdQuery({ id }));
  return { ask, github };
}

describe("BoardIssueDetailFindByIdHandler", () => {
  it("reads the detail of an issue of the board from GitHub", async () => {
    const { ask } = setUp();

    const { items } = await ask("1");

    expect(items).toEqual([{ id: "1", ...detail }]);
  });

  it.each([
    ["is not a stored issue", null, "2"],
    ["closed over 14 days ago", new Date(now.getTime() - 15 * 86_400_000), "1"],
  ])("finds nothing, with no call, for what %s", async (_, closedAt, id) => {
    const { ask, github } = setUp(closedAt);

    await expect(ask(id)).resolves.toMatchObject({ items: [] });
    expect(github.findDetail).not.toHaveBeenCalled();
  });

  it("rejects a blank id", () => {
    expect(() => new BoardIssueDetailFindByIdQuery({ id: " " })).toThrow(
      expect.objectContaining({ code: "INVALID_REQUEST" }),
    );
  });
});
