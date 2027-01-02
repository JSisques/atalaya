import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { describe, expect, it, vi } from "vitest";
import { BoardItemCommentCommand } from "@/contexts/board/application/commands/board-item-comment/board-item-comment.command";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardIssueMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-issue-mcp/board-issue-mcp.mapper";
import { BoardItemCommentTool } from "./board-item-comment.tool";

const name = "board-item-comment";
const result = { id: "1" };

function setUp() {
  const dispatch = vi.fn().mockResolvedValue(result);
  const registry = new McpToolRegistry(
    { dispatch } as unknown as ICommandBus,
    {} as IQueryBus,
  );
  registry.register(new BoardItemCommentTool(new BoardIssueMcpMapper()));
  return { dispatch, registry };
}

describe("BoardItemCommentTool", () => {
  it("sends the command as the App, and answers its result", async () => {
    const { dispatch, registry } = setUp();

    const answer = await registry.dispatch(name, { id: "1", body: "a" });

    const sent = dispatch.mock.calls[0]![0];
    expect(sent).toBeInstanceOf(BoardItemCommentCommand);
    expect(sent).toMatchObject({
      author: { value: BoardAuthorEnum.APP },
      itemId: { value: "1" },
      body: { value: "a" },
    });
    expect(JSON.parse(answer)).toEqual(result);
  });

  it.each([
    { id: "1" },
    { body: "a" },
    { id: "1", body: " " },
    { id: "1", body: "a", author: "owner" },
  ])("rejects %j", async (args) => {
    const { dispatch, registry } = setUp();

    await expect(registry.dispatch(name, args)).rejects.toThrow(
      InvalidRequestException,
    );
    expect(dispatch).not.toHaveBeenCalled();
  });
});
