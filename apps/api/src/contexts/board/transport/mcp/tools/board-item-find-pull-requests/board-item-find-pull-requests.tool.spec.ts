import { describe, expect, it, vi } from "vitest";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardItemTypeEnum } from "@/contexts/board/domain/enums/board-item-type/board-item-type.enum";
import { BoardPullRequestStateEnum } from "@/contexts/board/domain/enums/board-pull-request-state/board-pull-request-state.enum";
import { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import { BoardItemMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-item-mcp/board-item-mcp.mapper";
import { BoardItemFindPullRequestsTool } from "./board-item-find-pull-requests.tool";

const name = "board-item-find-pull-requests";
const found = new BoardItemViewModel({
  id: "a",
  type: BoardItemTypeEnum.ISSUE,
  project: "app",
  number: 1,
  title: "Sample",
  url: "https://github.example/acme/app/issues/1",
  column: BoardColumnEnum.BACKLOG,
  status: null,
  closeReason: null,
  draft: false,
  pullRequests: [
    {
      project: "app",
      number: 2,
      title: "Fix it",
      url: "https://github.example/acme/app/pull/2",
      state: BoardPullRequestStateEnum.OPEN,
    },
  ],
});

function setUp() {
  const ask = vi.fn().mockResolvedValue(new PaginatedResult([found], 1, 1, 1));
  const registry = new McpToolRegistry(
    {} as ICommandBus,
    { ask } as unknown as IQueryBus,
  );
  registry.register(
    new BoardItemFindPullRequestsTool(new BoardItemMcpMapper()),
  );
  return { ask, registry };
}

describe("BoardItemFindPullRequestsTool", () => {
  it("asks with the filters and answers what it finds", async () => {
    const { ask, registry } = setUp();

    const answer = await registry.dispatch(name, {
      text: "sam",
      project: "app",
      notPlanned: true,
    });

    expect(ask.mock.calls[0]![0]).toMatchObject({
      text: "sam",
      project: "app",
      notPlanned: true,
    });
    expect(JSON.parse(answer)).toEqual([
      expect.objectContaining({
        number: 2,
        issues: [{ project: "app", number: 1 }],
      }),
    ]);
  });

  it("leaves out what was not planned by default, as the board does", async () => {
    const { ask, registry } = setUp();

    await registry.dispatch(name, {});

    expect(ask.mock.calls[0]![0]).toMatchObject({ notPlanned: false });
  });

  it.each([{ project: 1 }, { notPlanned: "yes" }, { status: "Todo" }])(
    "rejects %j",
    async (args) => {
      const { ask, registry } = setUp();

      await expect(registry.dispatch(name, args)).rejects.toThrow(
        InvalidRequestException,
      );
      expect(ask).not.toHaveBeenCalled();
    },
  );
});
