import { describe, expect, it, vi } from "vitest";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardItemNotFoundException } from "@/contexts/board/domain/exceptions/board-item-not-found/board-item-not-found.exception";
import { BoardItemCommentCommand } from "./board-item-comment.command";
import { BoardItemCommentHandler } from "./board-item-comment.handler";

const issue = { closedAt: null };

function setUp() {
  const github = { comment: vi.fn() };
  const moves = {
    findIssue: vi.fn(async (id: string) => (id === "1" ? issue : null)),
    save: vi.fn(),
  };
  const handler = new BoardItemCommentHandler(github as never, moves as never, {
    now: () => new Date(),
  });
  return { handler, github };
}
const comment = (body: string, id = "1") =>
  new BoardItemCommentCommand({ author: BoardAuthorEnum.APP, id, body });

describe("BoardItemCommentHandler", () => {
  it("comments the issue with the text as typed", async () => {
    const { handler, github } = setUp();

    await expect(handler.execute(comment("  a note\n"))).resolves.toEqual({
      id: "1",
    });

    expect(github.comment).toHaveBeenCalledWith(
      issue,
      "  a note\n",
      BoardAuthorEnum.APP,
    );
  });

  it("fails with no call for what is not on the board", async () => {
    const { handler, github } = setUp();

    await expect(handler.execute(comment("a", "2"))).rejects.toThrow(
      BoardItemNotFoundException,
    );
    expect(github.comment).not.toHaveBeenCalled();
  });

  it.each(["", " \n\t ", "a".repeat(65_537)])("rejects the body %#", (body) => {
    expect(() => comment(body)).toThrow(
      expect.objectContaining({ code: "INVALID_REQUEST" }),
    );
  });
});
