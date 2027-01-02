import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { describe, expect, it, vi } from "vitest";
import { BoardItemCreateCommand } from "@/contexts/board/application/commands/board-item-create/board-item-create.command";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardIssueMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-issue-mcp/board-issue-mcp.mapper";
import { BoardItemCreateTool } from "./board-item-create.tool";

const name = "board-item-create";
const result = { id: "1", project: "app", number: 2 };

function setUp() {
  const dispatch = vi.fn().mockResolvedValue(result);
  const registry = new McpToolRegistry(
    { dispatch } as unknown as ICommandBus,
    {} as IQueryBus,
  );
  registry.register(new BoardItemCreateTool(new BoardIssueMcpMapper()));
  return { dispatch, registry };
}

describe("BoardItemCreateTool", () => {
  it("sends the command as the App, and answers its result", async () => {
    const { dispatch, registry } = setUp();

    const answer = await registry.dispatch(name, {
      repositoryName: "app",
      type: "bug",
      title: "a",
      description: "b",
    });

    const sent = dispatch.mock.calls[0]![0];
    expect(sent).toBeInstanceOf(BoardItemCreateCommand);
    expect(sent).toMatchObject({
      author: { value: BoardAuthorEnum.APP },
      repositoryName: { value: "app" },
      type: { value: "bug" },
      title: { value: "a" },
      description: { value: "b" },
    });
    expect(JSON.parse(answer)).toEqual(result);
  });

  it("takes an issue with no description", async () => {
    const { dispatch, registry } = setUp();

    await registry.dispatch(name, {
      repositoryName: "app",
      type: "feature",
      title: "a",
    });

    expect(dispatch.mock.calls[0]![0]).toMatchObject({
      description: { value: "" },
    });
  });

  it.each([
    { type: "bug", title: "a" },
    { repositoryName: " ", type: "bug", title: "a" },
    { repositoryName: "app", title: "a" },
    { repositoryName: "app", type: "bug" },
    { repositoryName: "app", type: "bug", title: "a", author: "owner" },
  ])("rejects %j", async (args) => {
    const { dispatch, registry } = setUp();

    await expect(registry.dispatch(name, args)).rejects.toThrow(
      InvalidRequestException,
    );
    expect(dispatch).not.toHaveBeenCalled();
  });
});
