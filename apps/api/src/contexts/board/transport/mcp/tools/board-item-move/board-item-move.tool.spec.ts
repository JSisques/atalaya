import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { describe, expect, it, vi } from "vitest";
import { BoardItemMoveCommand } from "@/contexts/board/application/commands/board-item-move/board-item-move.command";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardIssueMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-issue-mcp/board-issue-mcp.mapper";
import { BoardItemMoveTool } from "./board-item-move.tool";

const name = "board-item-move";
const result = { id: "1" };

function setUp() {
  const dispatch = vi.fn().mockResolvedValue(result);
  const registry = new McpToolRegistry(
    { dispatch } as unknown as ICommandBus,
    {} as IQueryBus,
  );
  registry.register(new BoardItemMoveTool(new BoardIssueMcpMapper()));
  return { dispatch, registry };
}

describe("BoardItemMoveTool", () => {
  it("sends the command as the App, and answers its result", async () => {
    const { dispatch, registry } = setUp();

    const answer = await registry.dispatch(name, {
      id: "1",
      column: "in-review",
    });

    const sent = dispatch.mock.calls[0]![0];
    expect(sent).toBeInstanceOf(BoardItemMoveCommand);
    expect(sent).toMatchObject({
      author: { value: BoardAuthorEnum.APP },
      itemId: { value: "1" },
      column: { value: "in-review" },
    });
    expect(JSON.parse(answer)).toEqual(result);
  });

  it.each([
    { id: "1" },
    { column: "done" },
    { id: "1", column: "todo" },
    { id: "1", column: "done", author: "owner" },
  ])("rejects %j", async (args) => {
    const { dispatch, registry } = setUp();

    await expect(registry.dispatch(name, args)).rejects.toThrow(
      InvalidRequestException,
    );
    expect(dispatch).not.toHaveBeenCalled();
  });
});
