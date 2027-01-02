import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { validateInput } from "@jsisques/ddd-kit/transport";
import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { BOARD_PERMISSIONS } from "@/contexts/board/application/constants/board-permissions/board-permissions.constants";
import { BoardItemFindAllQuery } from "@/contexts/board/application/queries/board-item-find-all/board-item-find-all.query";
import type { BoardItemViewModel } from "@/contexts/board/domain/view-models/board-item/board-item.view-model";
import { BoardItemMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-item-mcp/board-item-mcp.mapper";
import { boardItemFindAllSchema } from "@/contexts/board/transport/mcp/schemas/board-item-find-all/board-item-find-all.schema";

@RequirePermissions(BOARD_PERMISSIONS.read)
@McpTool()
export class BoardItemFindIssuesTool implements IMcpTool<
  PaginatedResult<BoardItemViewModel>
> {
  readonly name = "board-item-find-issues";
  readonly description =
    "Finds the issues of the board, newest first: the open ones, and the ones closed in the last 14 days. " +
    "Each one has its column, its status in GitHub (null if it has none) and the pull requests that close it";
  readonly inputSchema = z.toJSONSchema(boardItemFindAllSchema) as {
    type: "object";
  };

  constructor(private readonly mapper: BoardItemMcpMapper) {}

  async createMessage(input: unknown) {
    const filters = await validateInput(boardItemFindAllSchema, input);
    return new BoardItemFindAllQuery({
      ...filters,
      notPlanned: filters.notPlanned ?? false,
    });
  }

  serializeResult(result: PaginatedResult<BoardItemViewModel>): string {
    return JSON.stringify(this.mapper.toIssues(result));
  }
}
