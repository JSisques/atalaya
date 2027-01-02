import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { describe, expect, it, vi } from "vitest";
import { BoardItemEditCommand } from "@/contexts/board/application/commands/board-item-edit/board-item-edit.command";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardIssueMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-issue-mcp/board-issue-mcp.mapper";
import { BoardItemEditTool } from "./board-item-edit.tool";

const name = "board-item-edit";
const result = { id: "1" };

function setUp() {
  const dispatch = vi.fn().mockResolvedValue(result);
  const registry = new McpToolRegistry(
    { dispatch } as unknown as ICommandBus,
    {} as IQueryBus,
  );
  registry.register(new BoardItemEditTool(new BoardIssueMcpMapper()));
  return { dispatch, registry };
}

describe("BoardItemEditTool", () => {
  it("sends the command as the App, and answers its result", async () => {
    const { dispatch, registry } = setUp();

    const answer = await registry.dispatch(name, {
      id: "1",
      title: "a",
      description: "b",
    });

    const sent = dispatch.mock.calls[0]![0];
    expect(sent).toBeInstanceOf(BoardItemEditCommand);
    expect(sent).toMatchObject({
      author: { value: BoardAuthorEnum.APP },
      itemId: { value: "1" },
      title: { value: "a" },
      description: { value: "b" },
    });
    expect(JSON.parse(answer)).toEqual(result);
  });

  it.each([
    { id: "1" },
    { title: "a" },
    { id: "1", description: "" },
    { id: "1", description: " \n" },
    { id: "1", title: "a", author: "owner" },
  ])("rejects %j", async (args) => {
    const { dispatch, registry } = setUp();

    await expect(registry.dispatch(name, args)).rejects.toThrow(
      InvalidRequestException,
    );
    expect(dispatch).not.toHaveBeenCalled();
  });
});
