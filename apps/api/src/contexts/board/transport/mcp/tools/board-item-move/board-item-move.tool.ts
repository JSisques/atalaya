import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { validateInput } from "@jsisques/ddd-kit/transport";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { BoardItemMoveCommand } from "@/contexts/board/application/commands/board-item-move/board-item-move.command";
import type { IBoardItemMoveResult } from "@/contexts/board/application/commands/board-item-move/board-item-move.result";
import { BOARD_PERMISSIONS } from "@/contexts/board/application/constants/board-permissions/board-permissions.constants";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardIssueMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-issue-mcp/board-issue-mcp.mapper";
import { boardItemMoveSchema } from "@/contexts/board/transport/mcp/schemas/board-item-move/board-item-move.schema";

@RequirePermissions(BOARD_PERMISSIONS.write)
@McpTool()
export class BoardItemMoveTool implements IMcpTool<IBoardItemMoveResult> {
  readonly name = "board-item-move";
  readonly description =
    "Moves an issue to another column of the board, which sets its status in GitHub. " +
    "Moving it to done closes it, and moving it out of done opens it again";
  readonly inputSchema = z.toJSONSchema(boardItemMoveSchema) as {
    type: "object";
  };

  constructor(private readonly mapper: BoardIssueMcpMapper) {}

  async createMessage(input: unknown) {
    return new BoardItemMoveCommand({
      ...(await validateInput(boardItemMoveSchema, input)),
      author: BoardAuthorEnum.APP,
    });
  }

  serializeResult(result: IBoardItemMoveResult): string {
    return JSON.stringify(this.mapper.toChangedResponse(result));
  }
}
