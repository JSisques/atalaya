import type { IMcpTool } from "@jsisques/ddd-kit/mcp";
import { validateInput } from "@jsisques/ddd-kit/transport";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { McpTool } from "@jsisques/nestjs-kit/mcp";
import { z } from "zod";
import { BoardItemEditCommand } from "@/contexts/board/application/commands/board-item-edit/board-item-edit.command";
import type { IBoardItemEditResult } from "@/contexts/board/application/commands/board-item-edit/board-item-edit.result";
import { BOARD_PERMISSIONS } from "@/contexts/board/application/constants/board-permissions/board-permissions.constants";
import { BoardAuthorEnum } from "@/contexts/board/domain/enums/board-author/board-author.enum";
import { BoardIssueMcpMapper } from "@/contexts/board/transport/mcp/mappers/board-issue-mcp/board-issue-mcp.mapper";
import { boardItemEditSchema } from "@/contexts/board/transport/mcp/schemas/board-item-edit/board-item-edit.schema";

@RequirePermissions(BOARD_PERMISSIONS.write)
@McpTool()
export class BoardItemEditTool implements IMcpTool<IBoardItemEditResult> {
  readonly name = "board-item-edit";
  readonly description =
    "Changes the title of an issue of the board, its description or both. " +
    "What is not sent stays as it is";
  readonly inputSchema = z.toJSONSchema(boardItemEditSchema) as {
    type: "object";
  };

  constructor(private readonly mapper: BoardIssueMcpMapper) {}

  async createMessage(input: unknown) {
    return new BoardItemEditCommand({
      ...(await validateInput(boardItemEditSchema, input)),
      author: BoardAuthorEnum.APP,
    });
  }

  serializeResult(result: IBoardItemEditResult): string {
    return JSON.stringify(this.mapper.toChangedResponse(result));
  }
}
