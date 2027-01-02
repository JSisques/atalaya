import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { validateInput } from "@jsisques/ddd-kit/transport";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { BoardItemMoveCommand } from "@/contexts/board/application/commands/board-item-move/board-item-move.command";
import type { IBoardItemMoveResult } from "@/contexts/board/application/commands/board-item-move/board-item-move.result";
import { BOARD_PERMISSIONS } from "@/contexts/board/application/constants/board-permissions/board-permissions.constants";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardColumnEnum } from "@/contexts/board/domain/enums/board-column/board-column.enum";
import { BoardIssueMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-issue-mcp/board-issue-mcp.mapper";
import { boardItemCloseSchema } from "@/contexts/board/transport/mcp/schemas/board-item-close/board-item-close.schema";

@RequirePermissions(BOARD_PERMISSIONS.write)
@McpTool()
export class BoardItemCloseTool implements IMcpTool<IBoardItemMoveResult> {
  readonly name = "board-item-close";
  readonly description =
    "Closes an issue of the board as completed, which moves it to done. " +
    "To open it again, move it to another column";
  readonly inputSchema = z.toJSONSchema(boardItemCloseSchema) as {
    type: "object";
  };

  constructor(private readonly mapper: BoardIssueMcpMapper) {}

  async createMessage(input: unknown) {
    return new BoardItemMoveCommand({
      ...(await validateInput(boardItemCloseSchema, input)),
      column: BoardColumnEnum.DONE,
      author: BoardAuthorEnum.APP,
    });
  }

  serializeResult(result: IBoardItemMoveResult): string {
    return JSON.stringify(this.mapper.toChangedResponse(result));
  }
}
